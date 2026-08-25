import { getSupabaseAdmin, STORAGE_BUCKETS } from "@/lib/supabase";
import { isAllowedAvatarFile } from "@/lib/upload-allowed";

const MAX_BYTES = 8 * 1024 * 1024;

/** Extract Google Drive file id from common Form / share URLs. */
export function extractGoogleDriveFileId(url: string): string | null {
  const u = url.trim();
  if (!u) return null;
  const byQuery = u.match(/[?&]id=([a-zA-Z0-9_-]{10,})/);
  if (byQuery) return byQuery[1];
  const byFile = u.match(/\/file\/d\/([a-zA-Z0-9_-]{10,})/);
  if (byFile) return byFile[1];
  const byD = u.match(/\/d\/([a-zA-Z0-9_-]{10,})/);
  if (byD) return byD[1];
  return null;
}

function looksLikeHtml(buf: Buffer, contentType: string): boolean {
  if (contentType.includes("text/html")) return true;
  const head = buf.slice(0, 64).toString("utf8").toLowerCase();
  return head.includes("<!doctype") || head.includes("<html");
}

function extFromMime(mime: string): string {
  if (mime.includes("png")) return "png";
  if (mime.includes("webp")) return "webp";
  if (mime.includes("gif")) return "gif";
  if (mime.includes("bmp")) return "bmp";
  if (mime.includes("heic") || mime.includes("heif")) return "heic";
  return "jpg";
}

async function downloadOnce(
  fetchUrl: string
): Promise<{ bytes: Buffer; contentType: string } | null> {
  const res = await fetch(fetchUrl, {
    redirect: "follow",
    headers: {
      "User-Agent":
        "Mozilla/5.0 (compatible; EmpHCM-Import/1.0; +https://localhost)",
      Accept: "image/*,*/*",
    },
  });
  if (!res.ok) return null;
  const contentType = (res.headers.get("content-type") || "").toLowerCase();
  const bytes = Buffer.from(await res.arrayBuffer());
  if (bytes.length < 80 || bytes.length > MAX_BYTES) return null;
  if (looksLikeHtml(bytes, contentType)) {
    // Large-file virus-scan interstitial — try confirm token once
    const html = bytes.toString("utf8");
    const confirm = html.match(/confirm=([0-9A-Za-z_-]+)/);
    const idMatch = fetchUrl.match(/id=([a-zA-Z0-9_-]+)/);
    if (confirm && idMatch) {
      const retry = await fetch(
        `https://drive.google.com/uc?export=download&id=${idMatch[1]}&confirm=${confirm[1]}`,
        {
          redirect: "follow",
          headers: {
            "User-Agent":
              "Mozilla/5.0 (compatible; EmpHCM-Import/1.0; +https://localhost)",
          },
        }
      );
      if (!retry.ok) return null;
      const ct2 = (retry.headers.get("content-type") || "").toLowerCase();
      const buf2 = Buffer.from(await retry.arrayBuffer());
      if (buf2.length < 80 || looksLikeHtml(buf2, ct2)) return null;
      return { bytes: buf2, contentType: ct2 || "image/jpeg" };
    }
    return null;
  }
  return { bytes, contentType: contentType || "image/jpeg" };
}

/** Download image from Drive (anyone-with-link) or direct image URL. */
export async function fetchRemoteImage(sourceUrl: string): Promise<{
  bytes: Buffer;
  contentType: string;
  ext: string;
}> {
  const id = extractGoogleDriveFileId(sourceUrl);
  const candidates = id
    ? [
        `https://drive.google.com/uc?export=download&id=${id}`,
        `https://lh3.googleusercontent.com/d/${id}`,
        `https://drive.google.com/thumbnail?id=${id}&sz=w2000`,
        sourceUrl.trim(),
      ]
    : [sourceUrl.trim()];

  let lastHint = "Could not download image";
  for (const url of candidates) {
    try {
      const got = await downloadOnce(url);
      if (!got) {
        lastHint = "Download failed or not an image (check Anyone-with-link)";
        continue;
      }
      const mime = got.contentType.split(";")[0].trim() || "image/jpeg";
      const ext = extFromMime(mime);
      if (
        !isAllowedAvatarFile({
          type: mime.startsWith("image/") ? mime : "image/jpeg",
          name: `file.${ext}`,
        })
      ) {
        // Drive sometimes returns octet-stream — still accept if magic looks like image
        const magic = got.bytes.slice(0, 4);
        const isJpeg = magic[0] === 0xff && magic[1] === 0xd8;
        const isPng =
          magic[0] === 0x89 &&
          magic[1] === 0x50 &&
          magic[2] === 0x4e &&
          magic[3] === 0x47;
        if (!isJpeg && !isPng) {
          lastHint = `Unsupported type: ${mime}`;
          continue;
        }
        return {
          bytes: got.bytes,
          contentType: isPng ? "image/png" : "image/jpeg",
          ext: isPng ? "png" : "jpg",
        };
      }
      return { bytes: got.bytes, contentType: mime, ext };
    } catch {
      lastHint = "Network error downloading image";
    }
  }
  throw new Error(lastHint);
}

export type ImportMediaKind = "avatar" | "cnic_front" | "cnic_back";

/** Fetch remote/Drive image and store in Supabase (avatars or cnic bucket). */
export async function uploadImportImage(opts: {
  companyId: string;
  userId: string;
  kind: ImportMediaKind;
  sourceUrl: string;
}): Promise<{ url: string } | { error: string }> {
  try {
    if (!opts.sourceUrl?.trim()) return { error: "Empty media URL" };
    const { bytes, contentType, ext } = await fetchRemoteImage(opts.sourceUrl);
    const bucket =
      opts.kind === "avatar"
        ? STORAGE_BUCKETS.avatars
        : STORAGE_BUCKETS.cnic;
    const path = `${opts.companyId}/${opts.userId}/import-${opts.kind}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
    const supabase = getSupabaseAdmin();
    const { error } = await supabase.storage.from(bucket).upload(path, bytes, {
      contentType,
      upsert: false,
    });
    if (error) return { error: error.message };
    const { data } = supabase.storage.from(bucket).getPublicUrl(path);
    return { url: data.publicUrl };
  } catch (e) {
    return {
      error: e instanceof Error ? e.message : "Media upload failed",
    };
  }
}
