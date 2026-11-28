# Demo Readiness Audit (Pre-Change)

**Audit date:** 2026-11-28
**Scope:** Read-only repository and local workspace inventory before implementation
**Production access:** None. No deployment, database, external API, or production storage was accessed or changed.

## Project map

- The root npm scripts and Vercel configuration delegate the application build to `viji/viji_kids_academy`.
- Frontend: React, TypeScript, Vite, and React Router single-page application.
- Backend: Express API, Prisma ORM, PostgreSQL/Neon adapter, and role-based authentication.
- Integrations: PayU payments, UPI/manual payment submission, SMTP notifications, and S3/Cloudflare R2 object storage.
- Deployment configurations include Vercel and Cloudflare Worker support. CI, CD, and CodeQL workflows are present.
- The product contains public course, resource, and checkout pages; separate student, parent, teacher, and admin portals; and attendance, assignments, live classes, notices, notifications, payments, analytics, audit, and resource-management workflows.
- The backend mounts auth, course, file, live-class, parent, attendance, assignment, notification, analytics, audit, payment, RBAC, and management API routes. Admin pages are client-gated, while API authorization is implemented in backend middleware/routes.
- The Prisma schema includes user, education, payment, and uploaded-file data models.

## Client-facing identity and content found

- Names used across page titles, navigation, login screens, server responses, generated documents, and footers include the original academy/product identity.
- Existing public assets include original logo files and branded page imagery.
- Public content includes personal contact details, a physical address, external social-profile links, staff names, and named testimonial quotes.
- Payment UI and payment service fallbacks contain real payment/contact details. These must not be copied into a demo environment or retained in demo payment flows.
- Several frontend and backend fallback records contain original staff or learner identities and branded identifiers.

## Internal and development information found

- Developer/security documentation and deployment workflows are present in the source tree. These are not part of Vite's static output.
- Admin/login UI contains development-status text and technical connection guidance.
- The API root page and health response include product/environment/runtime and database diagnostic information.
- A local, ignored credential-named file exists; it is not tracked. Its contents were not included in this report.
- Local `.env` files exist but are ignored. Their values were not read or copied. Tracked environment examples contain variable names/placeholders rather than configured secret values.
- A local, ignored `dist` build exists and contains the existing brand. No source map files were found there. It must be rebuilt from sanitized sources before it can serve as a demo build.

## Data and environment boundary

- No database was queried. Production records, database configuration values, uploaded file contents, and deployed object storage therefore remain unverified.
- Local ignored backend storage contains uploaded files, including receipt-named files. Contents were not inspected, copied, or altered.
- No production database, `.env` file, local storage file, deployment configuration, or deployment target was changed during this audit.
- A separate demo database/environment is not currently proven to exist. Demo readiness must remain conditional until a dedicated demo database and credentials are configured and verified.

## Security review findings

The following findings were verified by static inspection. They are not claims about whether a production deployment is currently exposed; live environment settings and deployment state were not inspected.

| # | Severity | Finding | Evidence |
|---|----------|---------|----------|
| 1 | HIGH | Public teacher registration can update an existing teacher account and issue a session. | `backend/src/routes/auth.routes.ts:516-562, 614-625` |
| 2 | HIGH | Production-oriented seed scripts contain fixed administrator credentials. | `backend/prisma/seed.ts:26-42`; `backend/prisma/setup-production-credentials.ts:7-10, 36-50` |
| 3 | MEDIUM | The document viewer streams a file by ID before authentication and privacy/ownership checks. | `backend/src/routes/file.routes.ts:634-713, 786-787` |
| 4 | MEDIUM | Paid material may be unlocked without verified payment, and a paid PDF is also in the public static directory. | `backend/src/routes/file.routes.ts:272-355, 503-524`; `backend/src/utils/devFallbackStore.ts:571-584`; `public/downloads/` |
| 5 | MEDIUM | Download bearer tokens are placed in query-string URLs, while request logging records full URLs. | `backend/src/app.ts:73-78`; `backend/src/routes/file.routes.ts:258-267, 317-327, 430-440` |
| 6 | LOW | An unauthenticated health response can expose raw database errors and runtime/environment details. | `backend/src/app.ts:298-322` |

## Pre-change conclusion

This checkout is **not ready to present as a demo**. It contains original identity and personal contact data in public UI, unsafe payment fallbacks, local credential/configuration artifacts, and the security findings above. There is no verified isolated demo database, and no live-data or production-impact claim can be made from repository inspection alone.

## Post-change implementation and verification

**Verification date:** 2026-11-28
**Production impact:** No live production deployment, database, storage, or credentials were accessed or changed. Source code was modified locally; no deployment was performed.

### Changes made

- Replaced client-facing product identity with **Demo Platform**, **Demo Organization**, and `demo@example.com`; removed named testimonial content and replaced it with a neutral platform overview.
- Removed development-only login guidance and demo fallback credentials. Demo authentication now fails closed if its isolated database is unavailable; password reset reports that email delivery is unavailable.
- Disabled payment processing and outbound email in demo mode. Paid resource actions are disabled in demo mode, and the paid stories viewer is blocked.
- Added a demo backend launcher that requires `backend/.env.demo` and rejects non-local database hosts or database names that do not contain “demo.” Added a placeholder-only `.env.demo.example`; no actual demo credentials or database were created.
- Isolated demo uploads from existing upload storage and disabled demo use of R2/S3 credentials.
- Sanitized demo build output by removing known legacy logo assets and the paid stories PDF. Source assets and production configuration were not deleted or rewritten.
- Changed request logging to omit query strings. Download entitlement tokens are sent in the `X-Download-Token` header, not in download URLs.
- Added demo-safe health/root responses and neutralized some public API diagnostics in demo mode.

### Verification performed

- `npm run typecheck` — passed, including frontend and backend TypeScript checks.
- `npm run test:all` — passed: 7 frontend tests and 36 backend unit security checks.
- `npm run lint` — completed with existing warnings and no errors.
- `npm run demo:build` — passed. The build sanitizer removed the known old logo assets and paid stories PDF.
- Final `npm run typecheck` and `npm run demo:build` after the paid-resource UI guard adjustment — passed.
- After remediating the remaining security findings, including database-backed teacher assignment verification for document viewing, `npm run typecheck` and `npm run test:all` (7 frontend tests and 36 backend unit security checks) passed. `npm run lint` completed with existing warnings and no errors; `git diff --check` passed.
- Updated integration security/payment test cases to cover document ownership checks and header-only download tokens. They were not executed because those suites may use a configured database; no database was accessed or changed.
- Source search found no tokenized download URLs or PayU redirect token parameters in frontend/backend source. Query-token access remains intentionally supported by a separate serverless image-preview path and is not used for download entitlements.
- `git diff --check` — passed; Git reported only line-ending normalization warnings.
- Final generated `dist` inspection found no `.map` source maps and no known legacy logo filenames. A different static PDF (`jolly_phonics_long_vowel_sounds_and_spellings_guide.pdf`) remains in the output; it was not identified as the paid stories asset targeted by the sanitizer and its licensing/content status was not independently verified.
- Browser check of the built demo confirmed the neutral page title, identity, footer email, and responsive layout previously measured at 390×844 without horizontal overflow. The `/products` page remained in a loading state because the backend returned 502; paid-resource controls could not be visually exercised against API-provided resource data. The compiled UI guard and successful build were verified, but a live payment-flow test was not possible.
- The demo backend launcher correctly refused to start without `backend/.env.demo`.

### Security finding disposition

| Original finding | Current disposition |
|---|---|
| Public teacher registration could take over an existing teacher account. | Remediated in the demo/auth registration flow; static test suite passed. Live authentication was not verified because no demo database is configured. |
| Seed scripts contained fixed administrator credentials. | Remediated by removing fixed fallback credentials. No seed was run against any database. |
| Document viewer streamed files without authentication or ownership checks; unresolved database-backed teacher profiles could also inherit fallback course access. | Authentication is required and the viewer now checks admin role, uploader/assigned teacher access, explicit student/parent distributions, and public free-resource status. Teacher identity and course assignments are revalidated against the connected database; fallback assignments are used only while offline. Unknown IDs no longer synthesize a file response. Added cross-user and conditional fallback-only teacher regression assertions; the database-backed integration suite was not run. |
| Paid materials could be unlocked without verified payment, and a paid PDF was publicly packaged. | Demo payment processing is blocked and the known paid stories PDF is removed from demo output. Other source/static materials remain and were not broadly assessed for licensing or distribution rights. |
| Download JWTs appeared in query URLs and full URLs were logged. | Download tokens now travel in the `X-Download-Token` header; download URLs and payment redirects no longer embed tokens. Public resource IDs use the API route, which streams R2 content instead of redirecting to a presigned URL and marks downloads private/no-store. Updated payment/download test assertions; database-backed integration tests were not run. |
| Health responses could expose runtime/database diagnostics. | `/api/health` now returns only a generic health status (or generic unavailable status); runtime, environment, database configuration, and raw error details are not returned. |

### Readiness and remaining limitations

**Status: not ready for a complete client demonstration.** The static public shell can be previewed, but the demo database and `.env.demo` have not been provisioned, and no fictional dataset has been loaded. The public pages that require API data, authentication, dashboards, forms, file operations, database behavior, and role-based workflows therefore remain unverified. The browser's backend 502 responses are expected with the backend unconfigured and must not be presented as a functioning integrated demo.

Before presentation, configure an isolated demo database and demo-only credentials, load only fictional data, and exercise the real authentication and workflows. Assess remaining static learning materials and their distribution rights before exposing them. Do not copy production data, run production seeds, deploy, or connect this demo to production services.
