
# Cloudflare deployment

The repository-level `wrangler.jsonc` is the entry point for Cloudflare Builds.
From the repository root, use `npm install` (which installs the nested app and
backend dependencies), `npm run build`, and `npx wrangler deploy`. The root
Worker config points at `viji/viji_kids_academy/api/worker.ts` and its generated
`dist/` assets.

For application and runtime configuration, see
[`viji/viji_kids_academy/README.md`](viji/viji_kids_academy/README.md).

## Vercel deployment

Create the Vercel project with the repository root as its Root Directory. The
root `vercel.json` installs the nested frontend and backend dependencies,
runs the Vercel-specific API and frontend build, publishes
`viji/viji_kids_academy/dist`, and routes `/api/*` to the serverless handler in
`api/index.js`.

Set these Production and Preview environment variables in Vercel before using
API-backed features:

- `DATABASE_URL`: a dedicated PostgreSQL/Neon database URL.
- `JWT_SECRET`: a unique random secret with at least 32 characters.
- `FRONTEND_URL` and `ALLOWED_ORIGINS`: the deployed site's origin (comma
  separated for `ALLOWED_ORIGINS`).
- Configure PayU, SMTP, and R2 variables only when those integrations are
  intentionally enabled with dedicated credentials.

Do not enable `DEMO_MODE` on Vercel: the current demo database guard only
allows a localhost database. The isolated demo database and fictional dataset
are not provisioned yet, so configure a separate remote demo database and
review the demo guard before presenting API-backed workflows. Never point the
demo deployment at production data.
