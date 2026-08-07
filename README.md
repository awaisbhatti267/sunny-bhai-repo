# WorkNest HCM

Full-stack HR / HCM platform: **Next.js (React + TypeScript)** UI and API in one app, **Prisma** → **Supabase Postgres**, files on **Supabase Storage**, auth via **Auth.js / NextAuth**.

There is **no separate backend server**. Routes under `src/app/api/**` and Server Actions under `src/app/actions/**` are the backend.

```
Browser → Vercel (Next.js UI + API + Auth)
              ↓
         Supabase Postgres + Storage
```

Email delivery is **mocked for now** (alerts work in-app; no SMTP/Resend yet).

---

## Local development

### Prerequisites

- Node.js 20+
- Supabase project (Postgres + Storage) — see `.env.example`

### Setup

```bash
cp .env.example .env
# Fill DATABASE_URL, DIRECT_URL, AUTH_*, Supabase keys

npm install
npx prisma db push
npm run db:setup-storage
npm run db:seed
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

Demo accounts (after seed): `admin@hcm.com` / `Admin@123`, `hr@hcm.com` / `Hr@123456`, `ahmed@hcm.com` / `Emp@123456`.

### Useful scripts

| Script | Purpose |
|--------|---------|
| `npm run dev` | Local Next.js (webpack) |
| `npm run build` / `npm start` | Production build locally |
| `npm run db:push` | Sync Prisma schema to Postgres |
| `npm run db:seed` | Demo data (**blocked in production** unless `ALLOW_PROD_SEED=1`) |
| `npm run db:setup-storage` | Create Supabase Storage buckets |
| `npm run verify:phase10` | E2E smoke against a running server |
| `GET /api/health` | DB health check |

---

## Production deploy (Vercel)

**One Vercel project = frontend + backend (APIs).** Database and files stay on Supabase.

### 1. Prepare Supabase

1. Confirm Postgres is reachable (`DATABASE_URL` pooler + `DIRECT_URL` session).
2. Schema applied: `npx prisma db push` (from a trusted machine against the prod DB).
3. Buckets: `npm run db:setup-storage` against the prod Supabase project.
4. Seed only if you want demo data: `ALLOW_PROD_SEED=1 npm run db:seed` (avoid on a live customer DB).

### 2. Create Vercel project

1. Push this repo to GitHub (or use Vercel CLI).
2. [vercel.com/new](https://vercel.com/new) → import `hcm-platform` (or monorepo root that contains this app).
3. **Root Directory:** folder that contains `package.json` / `next.config.ts` if the app is nested.
4. Framework: Next.js (auto). Build uses `vercel.json` → `prisma generate && next build`.

### 3. Set environment variables

See **[docs/VERCEL_ENV.md](docs/VERCEL_ENV.md)** for the full checklist.

Minimum for Production:

- `DATABASE_URL`, `DIRECT_URL`
- `AUTH_SECRET`, `NEXTAUTH_SECRET` (same long random value)
- `AUTH_URL`, `NEXTAUTH_URL` → `https://YOUR_PROJECT.vercel.app`
- `AUTH_TRUST_HOST=true`
- `NEXT_PUBLIC_SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`

Do **not** set `SMTP_URL` yet (email not implemented). Do **not** set `ALLOW_PROD_SEED` on Vercel.

### 4. Deploy

**Dashboard:** Deploy after env vars are saved.

**CLI** (from this app directory):

```bash
npx vercel login
npx vercel          # preview
npx vercel --prod   # production
```

### 5. Smoke test

1. `https://YOUR_PROJECT.vercel.app/api/health` → `{ "ok": true, "db": "up", "email": "mocked" }`
2. Login as admin / HR
3. Spot-check leave or attendance
4. Confirm demo quick-login buttons are **not** shown (production)

### CLI deploy notes

- You need a Vercel account and `npx vercel login` (browser OAuth — cannot be completed by an automated agent).
- After the first production URL is known, set `AUTH_URL` / `NEXTAUTH_URL` to that HTTPS origin and redeploy if they still pointed at localhost.
- Step-by-step execute checklist: **[docs/DEPLOY.md](docs/DEPLOY.md)**.

---

## Schema changes in production

Prefer running `npx prisma db push` (or migrate) from CI/a trusted machine with `DIRECT_URL`. Do not rely on Vercel’s runtime to mutate schema. Never run `db:seed` on production without `ALLOW_PROD_SEED=1`.

---

## Email (current limitation)

[`src/lib/mail.ts`](src/lib/mail.ts) always returns mocked / not delivered. In-app alerts and “Mark without email” flows still work. Real SMTP/Resend is deferred to a later phase.

---

## Verify before launch

```bash
# With server running locally or BASE_URL=https://your-app.vercel.app
npm run verify:phase10
```

Phase 12 covers final verification and go-live polish.
