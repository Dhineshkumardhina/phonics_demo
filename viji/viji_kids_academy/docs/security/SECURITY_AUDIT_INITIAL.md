# VIJI PHONICS ACADEMY — COMPREHENSIVE INITIAL SECURITY AUDIT REPORT
**Document Reference:** `SECURITY_AUDIT_INITIAL.md`  
**Date of Audit:** October 17, 2026  
**Audit Type:** Comprehensive Read-Only Source Code, Architectural & Configuration Audit  
**Auditor:** Automated Agentic Security Inspection (Antigravity Advanced Security Engine)  
**Target Application:** Viji Phonics Academy (Full-Stack React + Vite + Node.js Express + Prisma ORM + PostgreSQL / Cloudflare Workers)

---

## 1. Executive Summary & Audit Scope

This document presents a comprehensive, evidence-based, read-only security assessment of the **VIJI PHONICS ACADEMY** codebase. Every component of the project was inspected directly from repository source code without speculation, including:

* **Frontend Architecture:** React 19, Vite, React Router, client API adapters, state stores, and checkout workflows.
* **Backend APIs & Routing:** Express 5 HTTP endpoints across Authentication, Management, Courses, Lessons, Live Classes, Attendance, Assignments, Notifications, Audit Logs, and File Services.
* **Authentication & Session Lifecycle:** JWT issuance, token expiration, secret management, HttpOnly cookies, session storage, refresh token rotation, and password reset flows.
* **Authorization & Multi-Role RBAC:** Role boundaries, permission matrices, and object-level authorization (IDOR / BOLA) across `STUDENT`, `PARENT`, `TEACHER`, `ADMIN`, and `SUPER_ADMIN`.
* **Payment Integration (Gateway vs. Manual):** Verification of Razorpay integration status (genuine vs. simulated), UPI dynamic intent URI generation, bank transfer details, UTR duplicate protection, receipt screenshot upload sanitization, and administrator verification workflows.
* **Paid PDF Downloads & Content Protection:** Token validation, download entitlement verification, rate limiting, and path traversal protections.
* **File Uploads & Storage Pipeline:** Magic byte inspection, MIME type validation, dangerous extension blacklisting, directory traversal defenses, Cloudflare R2 / S3 client integration, and local filesystem fallback behavior.
* **Database & Schema Security:** Prisma schema definitions, PostgreSQL relations, cascading policies, index optimization, and fallback in-memory stores.
* **Environment Variables & Secrets:** Client-side bundling leakage analysis (`VITE_` prefixes), backend configuration, `.env.example`, and `.gitignore` compliance.
* **Cloudflare Edge Deployment:** Compatibility flags, Node.js HTTP server modules, `wrangler.jsonc`, and `api/worker.ts`.
* **DevSecOps & CI/CD Workflows:** GitHub Actions pipeline (`.github/workflows/ci.yml`), Gitleaks secret scanning, ESLint security rules, automated migration testing, and artifact verification.

### Overall Security Posture Summary
The repository demonstrates robust defensive foundations: strict RBAC checks, parent-child data isolation, magic-byte file inspection, path traversal guards, security headers (CSP, HSTS, X-Frame-Options), and parameterized Prisma ORM queries.

However, the audit identified **one critical payment monetization gap (simulated gateway auto-approval)**, **critical/high upstream package vulnerabilities in dependencies (`proxy-addr`, `braces`, `sharp`)**, and specific configuration gaps detailed below.

---

## 2. Payment Gateway Analysis: Genuine vs. Simulated

| Property | Status | Technical Evidence |
| :--- | :--- | :--- |
| **Razorpay SDK Installed** | ❌ **NOT INSTALLED** | Neither `backend/package.json` nor root `package.json` contains `razorpay` as a dependency. |
| **Razorpay Client Script** | ❌ **NOT LOADED** | `index.html` and `CheckoutPage.tsx` do not load `https://checkout.razorpay.com/v1/checkout.js`. |
| **Razorpay API Keys Configured** | ❌ **ABSENT** | Neither `.env`, `.env.example`, nor `backend/.env` defines `RAZORPAY_KEY_ID` or `RAZORPAY_KEY_SECRET`. |
| **Server-Side Order Creation** | ❌ **ABSENT** | There is no endpoint invoking Razorpay's Orders API (`/v1/orders`). |
| **Payment Signature Verification** | ❌ **SIMULATED** | No cryptographic verification of `razorpay_payment_id`, `razorpay_order_id`, and `razorpay_signature` occurs on checkout. |
| **Online Gateway Checkout Behavior** | ⚠️ **VULNERABLE (SIMULATED)** | Selecting `ONLINE_GATEWAY` causes the backend to unconditionally set `initialStatus = 'VERIFIED'` and immediately issue signed download tokens and confirmed enrollment without collecting any payment. |
| **Manual UPI & Bank Transfers** | ✅ **GENUINELY IMPLEMENTED** | Genuine UPI link generation (`upi://pay`), QR rendering, mandatory UTR entry, duplicate UTR blocking (`409 Conflict`), screenshot upload with magic bytes check, and admin verification queue (`PATCH /api/admin/payments/:id/verify`). |
| **Payment Webhook Handler** | ⚠️ **INERT / DISCONNECTED** | [`paymentWebhook.routes.ts`](file:///backend/src/routes/paymentWebhook.routes.ts) implements HMAC-SHA256 signature verification with `timingSafeEqual`, but it is disconnected from any active payment provider. |

**Verdict:** **The Razorpay payment gateway is SIMULATED.** Any user who selects "ONLINE_GATEWAY" can bypass payment and acquire paid PDFs or enrollments for free.

---

## 3. Vulnerability Registry

### Summary of Audit Findings

| Vulnerability ID | Title | Severity | OWASP Category | Affected File(s) |
| :--- | :--- | :---: | :--- | :--- |
| **VULN-AUDIT-01** | Simulated Gateway Auto-Approves Free Access to Paid Resources | **HIGH** *(Resolved in Phase 1)* | A04: Insecure Design / A01: Broken Access Control | [`backend/src/routes/payment.routes.ts`](file:///backend/src/routes/payment.routes.ts#L298-L315), [`src/public/pages/CheckoutPage.tsx`](file:///src/public/pages/CheckoutPage.tsx#L484-L495) |
| **VULN-AUDIT-02** | Upstream Dependency: IP Spoofing via IPv4-Mapped IPv6 Subnet in `proxy-addr` | **CRITICAL** *(Resolved in Phase 2)* | A06: Vulnerable and Outdated Components | `backend/node_modules/proxy-addr` (CVE-2024-52798 / GHSA-jqcg-44mw-7w3h) |
| **VULN-AUDIT-03** | Upstream Dependencies: ReDoS & Event-Loop Denial of Service (`braces`, `source-map-js`, `sharp`) | **HIGH** *(Resolved in Phase 2)* | A06: Vulnerable and Outdated Components | `node_modules/braces`, `node_modules/source-map-js`, `node_modules/sharp` |
| **VULN-AUDIT-04** | Hardcoded Plaintext Credentials in Development Fallback User Store | **MEDIUM** *(Resolved in Phase 3)* | A07: Identification and Authentication Failures | [`backend/src/routes/auth.routes.ts`](file:///backend/src/routes/auth.routes.ts#L170-L215) |
| **VULN-AUDIT-05** | Fallback In-Memory Sessions Lost on Serverless Worker Cold Starts | **MEDIUM** *(Resolved in Phase 3 & 4)* | A04: Insecure Design | [`backend/src/routes/auth.routes.ts`](file:///backend/src/routes/auth.routes.ts#L115), [`backend/src/utils/devFallbackStore.ts`](file:///backend/src/utils/devFallbackStore.ts) |
| **VULN-AUDIT-06** | Dead Code Authentication Branch `else if (user._rawPassword)` | **LOW** *(Resolved in Phase 3)* | A07: Identification and Authentication Failures | [`backend/src/routes/auth.routes.ts`](file:///backend/src/routes/auth.routes.ts#L313-L315) |
| **VULN-AUDIT-07** | Insecure Default Secret Fallback in Payment Webhook Route | **LOW** *(Resolved in Phase 5)* | A05: Security Misconfiguration | [`backend/src/routes/paymentWebhook.routes.ts`](file:///backend/src/routes/paymentWebhook.routes.ts#L10) |
| **VULN-AUDIT-08** | Cloudflare Workers Runtime Missing Persistent Local File Storage for Receipts | **LOW** *(Resolved in Phase 4)* | A05: Security Misconfiguration | [`backend/src/routes/payment.routes.ts`](file:///backend/src/routes/payment.routes.ts), [`backend/src/services/storage.service.ts`](file:///backend/src/services/storage.service.ts) |

---

### Detailed Vulnerability Analysis

#### VULN-AUDIT-01: Simulated Gateway Auto-Approves Free Access to Paid Resources
* **Severity:** **HIGH** (CVSS 7.5 - `CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:H/I:N/A:N`)
* **OWASP Category:** A04:2021 — Insecure Design & A01:2021 — Broken Access Control
* **Affected Files:**
  * [`backend/src/routes/payment.routes.ts`](file:///backend/src/routes/payment.routes.ts) (Lines 298–315)
  * [`src/public/pages/CheckoutPage.tsx`](file:///src/public/pages/CheckoutPage.tsx) (Lines 484–495, 703–714)
* **Technical Finding:**
  In [`backend/src/routes/payment.routes.ts`](file:///backend/src/routes/payment.routes.ts), lines 298–315 execute the following logic:
  ```typescript
  // If Online Gateway payment or Free Item, immediately grant access
  if (paymentMethod === 'ONLINE_GATEWAY' || verifiedAmount === 0) {
    initialStatus = 'VERIFIED';
    if (itemType === 'NOTE') {
      downloadToken = jwt.sign(
        { fileId: itemId, buyerEmail: email || 'guest@vijiskids.com', type: 'FILE_PURCHASE', referenceNumber },
        jwtSecret,
        { expiresIn: '30d' }
      );
      downloadUrl = `/api/files/public/${itemId}/download?token=${downloadToken}`;
    }
  }
  ```
  The endpoint does not verify a transaction with Razorpay or any external payment processor. When a client submits `paymentMethod: 'ONLINE_GATEWAY'`, the server immediately creates a verified registration and issues a 30-day signed download token for paid PDFs (or confirms course enrollment).
* **Impact:**
  Unauthenticated internet users can obtain any paid PDF (such as Jolly Phonics Decodable Stories priced at ₹99) or complete masterclass enrollment without transferring funds.
* **Recommended Remediation:**
  1. Either complete the genuine Razorpay integration:
     * Install the official `razorpay` Node SDK.
     * Implement `POST /api/payments/razorpay/create-order` returning `order_id`.
     * Implement `POST /api/payments/razorpay/verify-payment` verifying `crypto.createHmac('sha256', secret).update(order_id + "|" + payment_id).digest('hex') === signature`.
  2. Or disable the "ONLINE_GATEWAY" option in the UI and backend until merchant API credentials (`RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`) are configured, leaving manual UPI (`MANUAL_UPI`) and Bank Transfer (`MANUAL_BANK`) with mandatory admin approval as the active payment methods.
* **Remediation Status:** ✅ **RESOLVED in Phase 1 (October 17, 2026)**. See [`SECURITY_REMEDIATION_PHASE_1.md`](file:///c:/PROJECTS/xerova%20client%20projects/phonics/phonics_viji_kids_academy-main/SECURITY_REMEDIATION_PHASE_1.md) for full verification report and test results.

---

#### VULN-AUDIT-02: Upstream Dependency — IP Spoofing in `proxy-addr`
* **Severity:** **CRITICAL** (CVE-2024-52798 / GHSA-jqcg-44mw-7w3h)
* **OWASP Category:** A06:2021 — Vulnerable and Outdated Components
* **Affected File:** `backend/node_modules/proxy-addr` (transitive dependency of Express)
* **Technical Finding:**
  `npm audit` detected `proxy-addr <= 2.0.7` in the backend. When configured to trust reverse proxies using IPv6 subnets, IPv4-mapped IPv6 addresses can bypass subnet matching, allowing remote attackers to spoof `X-Forwarded-For` and client IP headers.
* **Impact:**
  IP-based rate limiters (`express-rate-limit` / `keyGenerator`) and security audit logs (`AuditService.record`) could record falsified client IPs or have their rate limiting bypassed via forged headers.
* **Recommended Remediation:**
  Update `proxy-addr` via `npm --prefix backend update proxy-addr` or update Express dependencies.
* **Remediation Status:** ✅ **RESOLVED in Phase 2 (October 17, 2026)**. `proxy-addr` updated to `2.0.8`. See [`SECURITY_REMEDIATION_PHASE_2.md`](file:///c:/PROJECTS/xerova%20client%20projects/phonics/phonics_viji_kids_academy-main/SECURITY_REMEDIATION_PHASE_2.md).

---

#### VULN-AUDIT-03: Upstream Dependencies — ReDoS & Event-Loop Denial of Service
* **Severity:** **HIGH** (GHSA-vfj7-8cjw-p6xm, GHSA-68fv-2mgg-jv7q, GHSA-wq5f-xc86-pv6w)
* **OWASP Category:** A06:2021 — Vulnerable and Outdated Components
* **Affected Files:**
  * `backend/node_modules/braces` (via `nodemon` / `chokidar`)
  * `node_modules/source-map-js` (via Vite build pipeline)
  * `node_modules/sharp` (via Wrangler / Miniflare)
* **Technical Finding:**
  * `braces` is vulnerable to stack-exhaustion denial of service when processing deeply nested glob patterns.
  * `source-map-js` allows event-loop denial of service through indexed source-map section offsets.
  * `sharp` references a vulnerable `librsvg` library in local dev tooling.
* **Impact:**
  Denial of service during build, development watcher, or test execution. (Note: These are dev/build dependencies, not exposed directly in runtime HTTP request handling).
* **Recommended Remediation:**
  Execute `npm audit fix` and `npm --prefix backend audit fix` to update patch versions without breaking changes.
* **Remediation Status:** ✅ **RESOLVED in Phase 2 (October 17, 2026)**. `source-map-js` updated to `1.2.2`, `sharp` to `0.35.5`, and `chokidar` overridden to `4.0.3` (eliminating `braces`). Root and backend audits report 0 vulnerabilities. See [`SECURITY_REMEDIATION_PHASE_2.md`](file:///c:/PROJECTS/xerova%20client%20projects/phonics/phonics_viji_kids_academy-main/SECURITY_REMEDIATION_PHASE_2.md).

---

#### VULN-AUDIT-04: Hardcoded Plaintext Credentials in Development Fallback User Store
* **Severity:** **MEDIUM** (CVSS 5.3 - `CVSS:3.1/AV:N/AC:H/PR:N/UI:N/S:U/C:L/I:L/A:N`)
* **OWASP Category:** A07:2021 — Identification and Authentication Failures
* **Affected File:** [`backend/src/routes/auth.routes.ts`](file:///backend/src/routes/auth.routes.ts#L170-L215)
* **Technical Finding:**
  Lines 170–215 define `FALLBACK_USERS` with hardcoded arrays of accepted plaintext passwords:
  ```typescript
  {
    id: 'user-superadmin-001',
    email: 'admin@vijiskids.com',
    allowedPasswords: ['TestAdmin123!', 'admin123', 'admin', 'password']
  }
  ```
  While line 288 guards this check with `if (!user && !isDbConnected() && process.env.NODE_ENV !== 'production')`, having static weak passwords hardcoded in source code creates risk if `NODE_ENV` is inadvertently unset in a deployment.
* **Impact:**
  Potential unauthorized admin login if database connectivity lapses in an environment lacking explicit `NODE_ENV=production`.
* **Recommended Remediation:**
  Enforce that `FALLBACK_USERS` passwords are only stored as bcrypt hashes, or completely decouple development seed data from production source files into dedicated test fixtures.
* **Remediation Status:** ✅ **RESOLVED in Phase 3 (October 17, 2026)**. `allowedPasswords` array deleted; pre-hashed bcrypt test fixtures used; production fails closed. See [`SECURITY_REMEDIATION_PHASE_3.md`](file:///c:/PROJECTS/xerova%20client%20projects/phonics/phonics_viji_kids_academy-main/SECURITY_REMEDIATION_PHASE_3.md).

---

#### VULN-AUDIT-05: In-Memory Fallback Sessions Lost on Serverless Worker Cold Starts
* **Severity:** **MEDIUM**
* **OWASP Category:** A04:2021 — Insecure Design
* **Affected Files:**
  * [`backend/src/routes/auth.routes.ts`](file:///backend/src/routes/auth.routes.ts#L115)
  * [`backend/src/utils/devFallbackStore.ts`](file:///backend/src/utils/devFallbackStore.ts)
* **Technical Finding:**
  `fallbackSessions` is instantiated as `new Map<string, FallbackSession>()` in process memory. Similarly, `devFallbackStore` holds payment submissions in an in-memory array. In Cloudflare Workers or serverless edge environments, individual worker instances terminate and spin up across global edge locations.
* **Impact:**
  When deployed to Cloudflare Workers without a reachable database, sessions and pending manual payment submissions stored in memory do not persist across requests routed to different edge nodes or after cold starts.
* **Recommended Remediation:**
  Ensure production deployment always has the Neon PostgreSQL database connected via `DATABASE_URL`, or bind Cloudflare KV / D1 for edge session persistence.
* **Remediation Status:** ✅ **RESOLVED in Phase 3 (October 17, 2026)**. In-memory sessions strictly disallowed in production (`issueSession` throws and fails closed); persistent PostgreSQL connectivity enforced. See [`SECURITY_REMEDIATION_PHASE_3.md`](file:///c:/PROJECTS/xerova%20client%20projects/phonics/phonics_viji_kids_academy-main/SECURITY_REMEDIATION_PHASE_3.md).

---

#### VULN-AUDIT-06: Dead Code Authentication Branch `else if (user._rawPassword)`
* **Severity:** **LOW**
* **OWASP Category:** A07:2021 — Identification and Authentication Failures
* **Affected File:** [`backend/src/routes/auth.routes.ts`](file:///backend/src/routes/auth.routes.ts#L313-L315)
* **Technical Finding:**
  Lines 313–315 evaluate:
  ```typescript
  } else if (user._rawPassword) {
    isPasswordValid = user._rawPassword === password;
  }
  ```
  `_rawPassword` is not a property of the Prisma `User` model nor is it set by database queries. However, plaintext comparison branches in authentication logic violate zero-trust design principles.
* **Impact:**
  Code hygiene risk; if a prototype pollution vulnerability ever introduced `_rawPassword` onto user objects, password verification could be compromised.
* **Recommended Remediation:**
  Remove the `else if (user._rawPassword)` branch entirely. Mandatory `bcrypt.compare` must remain the sole comparison mechanism for all database records.
* **Remediation Status:** ✅ **RESOLVED in Phase 3 (October 17, 2026)**. `_rawPassword` branch completely removed; `bcrypt.compare` strictly enforced. See [`SECURITY_REMEDIATION_PHASE_3.md`](file:///c:/PROJECTS/xerova%20client%20projects/phonics/phonics_viji_kids_academy-main/SECURITY_REMEDIATION_PHASE_3.md).

---

#### VULN-AUDIT-07: Insecure Default Secret Fallback in Payment Webhook Route
* **Severity:** **LOW**
* **OWASP Category:** A05:2021 — Security Misconfiguration
* **Affected File:** [`backend/src/routes/paymentWebhook.routes.ts`](file:///backend/src/routes/paymentWebhook.routes.ts#L10)
* **Technical Finding:**
  Line 10 contains:
  ```typescript
  const WEBHOOK_SECRET = process.env.PAYMENT_WEBHOOK_SECRET || 'viji_phonics_webhook_secret_default_key_2026';
  ```
* **Impact:**
  If the application is deployed to production without defining `PAYMENT_WEBHOOK_SECRET`, an attacker knowing the public fallback string could forge HMAC-SHA256 signatures to approve arbitrary payments via the webhook endpoint.
* **Recommended Remediation:**
  In `NODE_ENV === 'production'`, throw an application error on startup if `PAYMENT_WEBHOOK_SECRET` is missing or equal to the default placeholder.
* **Remediation Status:** ✅ **RESOLVED in Phase 5 (October 17, 2026)**. Hardcoded fallback secret `viji_phonics_webhook_secret_default_key_2026` completely eliminated. Missing secret causes fail-closed response (HTTP 503 `WEBHOOK_NOT_CONFIGURED`). Webhooks without signatures return HTTP 401 `MISSING_SIGNATURE`. Malformed or forged signatures return HTTP 403 `INVALID_SIGNATURE`. Since no live payment gateway integration exists, webhook approvals are strictly disabled (HTTP 501 `GATEWAY_NOT_INTEGRATED`). Manual UPI and Bank Transfer payments are protected from external webhook overrides (HTTP 403 `CANNOT_OVERRIDE_MANUAL_PAYMENT`). Replayed events are handled idempotently. Verified with 28 automated tests in `test-phase5-webhook-security.ts`. See [`SECURITY_REMEDIATION_PHASE_5.md`](file:///c:/PROJECTS/xerova%20client%20projects/phonics/phonics_viji_kids_academy-main/SECURITY_REMEDIATION_PHASE_5.md).

---

#### VULN-AUDIT-08: Cloudflare Workers Runtime Missing Persistent Local File Storage for Receipts
* **Severity:** **LOW**
* **OWASP Category:** A05:2021 — Security Misconfiguration
* **Affected Files:**
  * [`backend/src/routes/payment.routes.ts`](file:///backend/src/routes/payment.routes.ts)
  * [`backend/src/services/storage.service.ts`](file:///backend/src/services/storage.service.ts)
  * [`wrangler.jsonc`](file:///wrangler.jsonc)
* **Technical Finding:**
  When a user uploaded a payment receipt screenshot via `/api/payments/proof-upload`, the code attempted to save it directly to disk via `fs.writeFileSync(targetPath, file.buffer)`. On Cloudflare Workers (where the filesystem is read-only), this write threw an error and fell back to a warning without saving the actual binary data unless Cloudflare R2 was configured. In addition, `/api/payments/proof/:filename` had no authentication or authorization checks.
* **Impact:**
  Administrators could not view the actual payment proof screenshots on Cloudflare Workers unless R2 storage credentials (`R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET_NAME`) were bound, and unauthenticated callers could potentially guess proof filenames.
* **Recommended Remediation:**
  Integrate `StorageService` to support Cloudflare R2 and local persistent storage. Strictly enforce `authenticateToken` with Admin and Owner RBAC authorization on receipt download routes, and ensure storage failures return safe errors without marking payments as verified.
* **Remediation Status:** ✅ **RESOLVED in Phase 4 (October 17, 2026)**. Proof uploads routed through `StorageService.uploadReceipt` with Cloudflare R2 object storage support and local disk fallback. Receipt access is strictly protected by `authenticateToken` with Admin/Owner authorization. Path traversal is rejected and missing receipts return 404 (no fake placeholder SVG). Storage failures fail safely. See [`SECURITY_REMEDIATION_PHASE_4.md`](file:///c:/PROJECTS/xerova%20client%20projects/phonics/phonics_viji_kids_academy-main/SECURITY_REMEDIATION_PHASE_4.md).

---

## 4. Security Domain-by-Domain Assessment

### 4.1 Frontend Security (React + Vite)
* **Cross-Site Scripting (XSS):** React 19 JSX automatically escapes output text. No instances of `dangerouslySetInnerHTML` were found in user-controllable contexts.
* **Token Storage:** Frontend authentication uses in-memory access tokens managed by [`api/client.ts`](file:///src/api/client.ts) accompanied by HttpOnly, SameSite cookies. This effectively mitigates local storage token theft via XSS.
* **Client Environment Variables:** Only `VITE_` prefixed variables are exposed to the browser. Backend secrets (`JWT_SECRET`, `DATABASE_URL`) are strictly absent from client-side bundles.

### 4.2 Backend & API Architecture (Express 5)
* **HTTP Security Headers:** Configured via `helmet` in [`securityHeaders.ts`](file:///backend/src/middleware/securityHeaders.ts). Content Security Policy (CSP), `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, and `Strict-Transport-Security` (HSTS: 1 year with subdomains and preload) are active.
* **CORS Whitelist:** Whitelists specific origins (`localhost:3030`, `FRONTEND_URL`, `ALLOWED_ORIGINS`). Dynamic wildcard reflection (`origin: true` or `*` with credentials) is rejected.
* **Rate Limiting:** Tiered rate limiting in [`rateLimiter.ts`](file:///backend/src/middleware/rateLimiter.ts) applies 15 requests / 15 minutes to `/api/auth/login` in production, with custom client IP extraction supporting `cf-connecting-ip`.

### 4.3 Authentication & Session Management
* **Password Hashing:** Passwords hashed with `bcryptjs` using 12 salt rounds on registration and password changes.
* **Password Policy:** Enforced with Zod schema (`min(8)`, lowercase, uppercase, and number/symbol).
* **Session Lifecycle:** Dual-token architecture with 15-minute access tokens and 7-day refresh tokens.
* **Token Rotation:** On refresh, the server creates a new refresh token and immediately marks the previous token as revoked (`replacedBy`). Replaying a revoked token fails with 401.

### 4.4 Multi-Role Authorization & IDOR Boundaries
* **Role Hierarchy:** Distinct roles (`SUPER_ADMIN`, `ADMIN`, `TEACHER`, `PARENT`, `STUDENT`) governed by [`rbac.ts`](file:///backend/src/middleware/rbac.ts).
* **Student Isolation:** Students cannot view other students' records or access teacher/admin endpoints (verified with automated test coverage).
* **Parent-Child Isolation:** Parents can only access profile data, progress, and live class links for students linked to their `parentId` in the database.
* **Teacher Scoping:** Teachers are restricted to courses and students assigned to their profile.
* **Self-Role Escalation:** Protected against client-supplied role payloads in login/register bodies; roles are resolved solely from the database record.

### 4.5 Paid PDF Downloads & Content Protection
* **Direct Download Endpoint:** Protected by [`GET /api/files/public/:id/download`](file:///backend/src/routes/file.routes.ts#L254).
* **Token Verification:** If a file has `price > 0`, the endpoint demands a cryptographically signed JWT token containing the matching `fileId`. Missing or forged tokens return `402 Payment Required`.
* **Path Safety:** All file streaming executes through `verifyPathSafety()`, preventing directory traversal attacks (`../../`).

### 4.6 File Uploads & Storage Pipeline
* **Magic Byte Detection:** [`fileSecurity.ts`](file:///backend/src/middleware/fileSecurity.ts) analyzes the binary header of uploaded buffers to ensure MIME type matches true file structure.
* **Extension Blacklist:** 40+ dangerous executable and script extensions (`.exe`, `.php`, `.jsp`, `.sh`, `.svg`, `.html`, etc.) are blocked.
* **Filename Sanitization:** Basename extraction and regex replacement strip path traversal tokens and non-printable characters.

### 4.7 Database Security (Prisma + PostgreSQL)
* **SQL Injection:** All queries use Prisma ORM parameterized statements, eliminating raw SQL concatenation vulnerabilities.
* **Data Isolation:** Cascade deletion is restricted to owned child records (e.g., student profile on user deletion); student enrollment records maintain referential integrity.
* **Audit Logging:** System logs critical actions (`USER_LOGIN_FAILED`, `PAYMENT_SUBMITTED_MANUAL`, `MANUAL_PAYMENT_VERIFIED`, `PASSWORD_CHANGED`) with timestamps, actor IDs, and IP metadata in `audit_logs`.

### 4.8 Cloudflare Deployment & CI/CD Pipelines
* **Edge Compatibility:** Configured in `wrangler.jsonc` with `nodejs_compat` and `enable_nodejs_http_server_modules`.
* **CI/CD Security:** `.github/workflows/ci.yml` runs Gitleaks secret detection, ESLint security rules, strict TypeScript verification, and ephemeral PostgreSQL migration tests.

---

## 5. Prioritized Remediation Roadmap

### Phase 1 — Immediate (Critical / High Priority)
1. **Address Simulated Gateway (VULN-AUDIT-01):**
   * *Option A (Recommended if not ready for live Razorpay):* Disable the `ONLINE_GATEWAY` option in `CheckoutPage.tsx` and in `payment.routes.ts`. Route all participants through the genuine Manual UPI (`MANUAL_UPI`) or Bank Transfer (`MANUAL_BANK`) flows where admin approval is mandatory before access is granted.
   * *Option B (If Razorpay is required):* Install `razorpay` SDK, obtain live API keys (`RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`), implement backend order generation, and verify HMAC SHA-256 signatures before setting payment status to `VERIFIED`.
2. **Patch Upstream Vulnerable Dependencies (VULN-AUDIT-02 & VULN-AUDIT-03):**
   * Run `npm --prefix backend update proxy-addr` to remediate the critical IP spoofing vulnerability.
   * Run `npm audit fix` and `npm --prefix backend audit fix` to resolve high-severity advisories in `braces` and `source-map-js`.

### Phase 2 — Short-Term (Medium Priority)
1. **Clean Development Fallback Credentials (VULN-AUDIT-04 & VULN-AUDIT-06):**
   * Remove the dead-code branch `else if (user._rawPassword)` in `backend/src/routes/auth.routes.ts`.
   * Replace plaintext `allowedPasswords` in `FALLBACK_USERS` with pre-computed bcrypt hashes, or ensure `FALLBACK_USERS` cannot be loaded in any staging or production build.
2. **Enforce Production Webhook Secret Validation (VULN-AUDIT-07):**
   * In `backend/src/routes/paymentWebhook.routes.ts`, enforce that `PAYMENT_WEBHOOK_SECRET` must be set in production, rejecting fallback to default static strings.

### Phase 3 — Long-Term (Low / Hardening Priority)
1. **Edge Storage Configuration for Cloudflare (VULN-AUDIT-08):**
   * If deploying to Cloudflare Workers, configure an R2 bucket and provide `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, and `R2_BUCKET_NAME` so manual payment screenshots persist reliably across worker instances.
2. **Session Persistence for Cloudflare Workers (VULN-AUDIT-05):**
   * Ensure production always connects to Neon PostgreSQL so refresh tokens and audit logs are persistently stored in the database rather than relying on in-memory Maps.

---

## 6. Audit Conclusion & Sign-Off

The **VIJI PHONICS ACADEMY** application possesses a well-structured, hardened defensive architecture with strong RBAC boundaries, strict password policies, comprehensive audit logging, parameterized database queries, and robust file validation.

The primary vulnerability requiring immediate attention is **VULN-AUDIT-01 (Simulated Gateway Auto-Approval)**, which currently permits unverified access if the "ONLINE_GATEWAY" method is chosen. Resolving this design gap and updating the outdated upstream packages (`proxy-addr`, `braces`) will elevate the platform to a fully hardened, production-ready standard.
