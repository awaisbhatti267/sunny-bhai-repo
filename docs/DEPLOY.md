# Deploy WorkNest to Vercel (execute checklist)

UI and API deploy together on **one** Vercel project. Supabase stays the database and file host.

## Before you start

- [ ] Supabase project ready (`DATABASE_URL` + `DIRECT_URL`)
- [ ] Schema pushed: `npx prisma db push`
- [ ] Storage buckets: `npm run db:setup-storage`
- [ ] Vercel account created at [vercel.com](https://vercel.com)

## Option A — Vercel Dashboard (recommended)

1. Push this repository to GitHub/GitLab/Bitbucket.
2. Vercel → **Add New Project** → import the repo.
3. Set **Root Directory** to `software complete like FLow HCM/hcm-platform` if the monorepo root is higher.
4. Add all variables from [VERCEL_ENV.md](./VERCEL_ENV.md) for **Production**.
5. Deploy.
6. Copy the production URL into `AUTH_URL` and `NEXTAUTH_URL`, save env, **Redeploy**.
7. Open `/api/health` and `/login`.

## Option B — Vercel CLI

From the `hcm-platform` directory:

```bash
npx vercel login
npx vercel link
npx vercel env add DATABASE_URL production
# …repeat for each required variable (see VERCEL_ENV.md)

npx vercel --prod
```

Or set env vars in the dashboard after `vercel link`, then `npx vercel --prod`.

Interactive login (`vercel login`) must be completed in your browser — the agent cannot finish OAuth for you.

## Post-deploy smoke

```text
GET https://YOUR_APP.vercel.app/api/health
→ { "ok": true, "db": "up", "email": "mocked" }

Login → dashboard → leave or attendance once
```

Optional E2E against production:

```bash
set BASE_URL=https://YOUR_APP.vercel.app
npm run verify:phase10
```

## What is NOT deployed to Vercel

| Concern | Host |
|---------|------|
| Next.js pages + `/api/*` + Auth | Vercel |
| Postgres | Supabase |
| File storage | Supabase |
| Outbound email | Not yet (mocked) |
