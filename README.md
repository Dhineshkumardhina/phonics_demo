
# Cloudflare deployment

The repository-level `wrangler.jsonc` is the entry point for Cloudflare Builds.
From the repository root, use `npm install` (which installs the nested app and
backend dependencies), `npm run build`, and `npx wrangler deploy`. The root
Worker config points at `viji/viji_kids_academy/api/worker.ts` and its generated
`dist/` assets.

For application and runtime configuration, see
[`viji/viji_kids_academy/README.md`](viji/viji_kids_academy/README.md).
