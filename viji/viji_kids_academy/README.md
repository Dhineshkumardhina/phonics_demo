
# Demo Platform

React/Vite frontend and Express API packaged as a Cloudflare Worker. The Worker
serves the single-page app and routes `/api` requests to the API runtime.

## Cloudflare Workers deployment

The Cloudflare configuration is `wrangler.jsonc`; the Worker is named
`phonics-viji-kids-academy`. Install dependencies from this directory with
`npm ci`, then use the local Wrangler version:

```sh
npm run build:cf
npx wrangler deploy --dry-run
npm run deploy:cf
```

`wrangler deploy` runs the configured `scripts/build-cf.cjs` build step. The
build produces `dist/` for static assets and bundles `api/worker.ts` for the
Worker runtime. Workers Logs and Traces are enabled in the Wrangler config.

### Runtime configuration

Before using API-backed features, configure these values in the Worker
environment through Cloudflare's dashboard or Wrangler secrets:

- `DATABASE_URL`: a dedicated PostgreSQL/Neon database for this deployment.
- `JWT_SECRET`: a unique random secret of at least 32 characters.
- `FRONTEND_URL` and `ALLOWED_ORIGINS`: the deployed site's origin.
- Payment, SMTP, and R2 settings only if those integrations have been
  separately configured and reviewed.

Never put credentials in `wrangler.jsonc` or commit `.dev.vars`/`.env` files.
The checked-in `.env.demo.example` is for a local isolated database. Its safety
guard requires localhost, so it cannot be used as a Cloudflare database URL.

The neutral demo frontend can be built locally with `npm run demo:build`, but
the Worker deployment uses the regular production build. An isolated remote
demo database and fictional dataset have not been provisioned; API workflows
are not ready for a complete demonstration until those are configured. Do not
connect this demo to production data or enable payment/email integrations
without configuring their dedicated credentials.
