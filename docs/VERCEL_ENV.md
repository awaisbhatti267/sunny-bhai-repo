# Vercel environment variables checklist

Set these in **Vercel → Project → Settings → Environment Variables**.

Apply to **Production** (and **Preview** if you use preview deploys). Use the same Supabase project for preview only if you accept shared demo data.

| Variable | Required | Notes |
|----------|----------|--------|
| `DATABASE_URL` | Yes | Supabase **pooler** URI (`?pgbouncer=true`, port 6543) |
| `DIRECT_URL` | Yes | Supabase **session** URI (port 5432) — needed for Prisma generate/push locally; keep set on Vercel for consistency |
| `AUTH_SECRET` | Yes | Long random secret (`openssl rand -base64 32`) |
| `NEXTAUTH_SECRET` | Yes | Same value as `AUTH_SECRET` |
| `AUTH_URL` | Yes | Production: `https://YOUR_PROJECT.vercel.app` (or custom domain) |
| `NEXTAUTH_URL` | Yes | Same as `AUTH_URL` |
| `AUTH_TRUST_HOST` | Yes | `true` |
| `NEXT_PUBLIC_SUPABASE_URL` | Yes | `https://xxxx.supabase.co` |
| `SUPABASE_SERVICE_ROLE_KEY` | Yes | Service role key (server only) |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Optional | Not required by current server upload path |
| `SMTP_URL` | No | **Do not set yet** — email transport is not implemented |
| `EMAIL_FROM` | No | Unused until real email is wired |
| `ALLOW_PROD_SEED` | No | Never set on Vercel unless you intentionally reseed demo data |

## After first deploy

1. If the production URL differs from what you set (custom domain), update `AUTH_URL` / `NEXTAUTH_URL` and redeploy.
2. Confirm `GET https://YOUR_PROJECT.vercel.app/api/health` returns `"ok": true`.
3. Log in with a real (or demo) account — demo quick-login buttons are **hidden** in production.

## Architecture reminder

- **UI + API + Auth** → this Vercel project (one deploy)
- **Postgres + Storage** → Supabase (not hosted on Vercel)
- **Email** → mocked until a later phase
