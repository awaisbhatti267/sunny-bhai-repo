/**
 * Smoke: community unread badges + recent sort.
 * Requires: npm run dev on localhost:3000 + seeded users.
 */
import { PrismaClient } from "@prisma/client";

const BASE = (process.env.BASE_URL || "http://localhost:3000").replace(/\/$/, "");

class CookieJar {
  private map = new Map<string, string>();
  absorb(res: Response) {
    const anyHeaders = res.headers as Headers & { getSetCookie?: () => string[] };
    const list =
      typeof anyHeaders.getSetCookie === "function"
        ? anyHeaders.getSetCookie()
        : [];
    const single = res.headers.get("set-cookie");
    for (const raw of list.length ? list : single ? [single] : []) {
      const part = raw.split(";")[0];
      const eq = part.indexOf("=");
      if (eq >= 0) this.map.set(part.slice(0, eq), part.slice(eq + 1));
    }
  }
  header() {
    return Array.from(this.map.entries())
      .map(([k, v]) => `${k}=${v}`)
      .join("; ");
  }
}

async function login(email: string, password: string) {
  const jar = new CookieJar();
  const csrfRes = await fetch(`${BASE}/api/auth/csrf`);
  jar.absorb(csrfRes);
  const csrf = (await csrfRes.json()).csrfToken as string;
  const body = new URLSearchParams({
    csrfToken: csrf,
    email,
    password,
    callbackUrl: `${BASE}/dashboard`,
    json: "true",
  });
  const res = await fetch(`${BASE}/api/auth/callback/credentials`, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      Cookie: jar.header(),
    },
    body,
    redirect: "manual",
  });
  jar.absorb(res);
  return jar;
}

async function api(
  jar: CookieJar,
  path: string,
  opts: { method?: string; body?: string } = {}
) {
  const res = await fetch(`${BASE}${path}`, {
    method: opts.method || "GET",
    headers: {
      Cookie: jar.header(),
      ...(opts.body ? { "Content-Type": "application/json" } : {}),
    },
    body: opts.body,
  });
  const json = await res.json().catch(() => ({}));
  return { status: res.status, json };
}

function assert(cond: boolean, msg: string) {
  if (!cond) throw new Error(`FAIL: ${msg}`);
}

async function main() {
  const db = new PrismaClient();
  try {
    const ahmed = await db.user.findUnique({
      where: { email: "ahmed@hcm.com" },
      select: { id: true },
    });
    const hr = await db.user.findUnique({
      where: { email: "hr@hcm.com" },
      select: { id: true },
    });
    assert(!!ahmed && !!hr, "seed users missing");

    const jarA = await login("ahmed@hcm.com", "Emp@123456");
    const jarH = await login("hr@hcm.com", "Hr@123456");

    const start = await api(jarA, "/api/community/dms", {
      method: "POST",
      body: JSON.stringify({ peerUserId: hr!.id }),
    });
    assert(start.status === 200, `start dm ${start.status}`);
    const convId = start.json.conversation.id as string;

    await db.directConversationMember.updateMany({
      where: { conversationId: convId, userId: hr!.id },
      data: { lastReadAt: new Date(Date.now() - 60_000) },
    });

    const sent = await api(jarA, `/api/community/dms/${convId}/messages`, {
      method: "POST",
      body: JSON.stringify({ body: `Unread smoke ${Date.now()}` }),
    });
    assert(sent.status === 200, `send dm ${sent.status}`);

    const listH = await api(jarH, "/api/community/dms");
    assert(listH.status === 200, "list dms");
    const conv = (listH.json.conversations || []).find(
      (c: { id: string }) => c.id === convId
    );
    console.log("HR unreadTotal", listH.json.unreadTotal, "conv", conv?.unreadCount);
    assert(listH.json.unreadTotal > 0, "dm unreadTotal");
    assert(conv?.unreadCount > 0, "dm conv unread");
    assert(
      listH.json.conversations[0]?.id === convId,
      "recent dm should be top"
    );

    const chA = await api(jarA, "/api/community/channels");
    const general = (chA.json.channels || []).find(
      (c: { slug: string; name: string }) =>
        c.slug === "general" || c.name === "general"
    );
    assert(!!general, "general channel");
    if (!general.joined) {
      await api(jarA, `/api/community/channels/${general.id}/join`, {
        method: "POST",
      });
    }
    await api(jarH, `/api/community/channels/${general.id}/join`, {
      method: "POST",
    });
    await db.communityChannelMember.updateMany({
      where: { channelId: general.id, userId: hr!.id },
      data: { lastReadAt: new Date(Date.now() - 60_000) },
    });

    const chMsg = await api(
      jarA,
      `/api/community/channels/${general.id}/messages`,
      {
        method: "POST",
        body: JSON.stringify({ body: `Channel unread smoke ${Date.now()}` }),
      }
    );
    assert(chMsg.status === 200, `channel send ${chMsg.status}`);

    const chH = await api(jarH, "/api/community/channels");
    const g2 = (chH.json.channels || []).find(
      (c: { id: string }) => c.id === general.id
    );
    const topJoined = (chH.json.channels || []).find(
      (c: { joined: boolean }) => c.joined
    );
    console.log(
      "channel unreadTotal",
      chH.json.unreadTotal,
      "general unread",
      g2?.unreadCount,
      "topJoined",
      topJoined?.name
    );
    assert(chH.json.unreadTotal > 0, "channel unreadTotal");
    assert(g2?.unreadCount > 0, "general unread");
    assert(topJoined?.id === general.id, "recent channel should be top joined");

    await api(jarH, `/api/community/dms/${convId}/messages?limit=80`);
    const listH2 = await api(jarH, "/api/community/dms");
    const conv2 = (listH2.json.conversations || []).find(
      (c: { id: string }) => c.id === convId
    );
    console.log("after open DM unread", listH2.json.unreadTotal, conv2?.unreadCount);
    assert(!(conv2?.unreadCount > 0), "DM unread should clear");

    await api(jarH, `/api/community/channels/${general.id}/messages?limit=80`);
    const chH2 = await api(jarH, "/api/community/channels");
    const g3 = (chH2.json.channels || []).find(
      (c: { id: string }) => c.id === general.id
    );
    console.log("after open channel unread", chH2.json.unreadTotal, g3?.unreadCount);
    assert(!(g3?.unreadCount > 0), "channel unread should clear");

    console.log("ALL SMOKE PASSED");
  } finally {
    await db.$disconnect();
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
