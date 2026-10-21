# Security Audit Independent Verification Report
**Project:** VIJI PHONICS ACADEMY  
**Document:** `SECURITY_AUDIT_VERIFICATION.md`  
**Audit Scope:** Independent Codebase Verification of Audit Findings & Edge Logic  
**Date:** October 2026  
**Status:** READ-ONLY Verification Complete  

---

## 1. Executive Verification Summary

An exhaustive, read-only inspection of the active source code was conducted to independently verify every finding reported in `SECURITY_AUDIT_INITIAL.md`. Each code path, middleware chain, database query, and routing guard was traced to determine accuracy, exploitability, and test coverage.

### Verification Results Matrix:
- **Total Initial Findings Verified:** 12
- **Confirmed Vulnerabilities / Operational Flaws:** 12 (100% confirmed)
- **Findings That No Longer Apply (False Positives):** 0
- **Additional Vulnerabilities Discovered:** 2 (BOLA on private file downloads; fallback data exposure on live classes)
- **Total Actionable Items:** 14

---

## 2. Detailed Verification of Initial Findings

### [VERIFY-VKA-01] Unauthenticated Paid-Material Purchase & Download-Token Issuance
- **Finding ID:** `VERIFY-VKA-01`
- **File & Route:** [`backend/src/routes/file.routes.ts`](file:///c:/PROJECTS/xerova%20client%20projects/phonics/viji/viji_kids_academy/backend/src/routes/file.routes.ts#L186-L295) -> `POST /api/files/public/:id/purchase`
- **Vulnerable Code Path:**
  `POST /public/:id/purchase` is declared before `fileRouter.use(authenticateToken)` on line 444, making it globally public. It parses `buyerName`, `buyerEmail`, `buyerPhone`, `paymentMethod`, and `transactionReference` from the request body. Without verifying the transaction reference with PayU or an administrative queue, it generates a 30-day signed JWT token via `jwt.sign({ fileId: file.id, ... }, jwtSecret, { expiresIn: '30d' })` and returns it with HTTP 200.
- **Verification Status:** **CONFIRMED (CRITICAL)**
- **Security Impact:** Complete paywall bypass. An attacker can obtain free valid download tokens for any paid book, note, or digital kit by sending an unauthenticated POST request with an arbitrary string as `transactionReference`.
- **Existing vs Missing Tests:**
  - *Existing:* `test-online-payment-security.ts` tests direct download without token (402).
  - *Missing:* A test verifying that `POST /api/files/public/:id/purchase` does not issue tokens for arbitrary unverified transaction references.
- **Smallest Safe Fix:** Remove client-side token issuance from `POST /public/:id/purchase`. Require all paid purchases to proceed through `POST /api/payments/payu/create-order` or `POST /api/payments/registration`.
- **Fix Dependencies:** `CheckoutPage.tsx` must ensure purchases route through PayU or manual payment verification.
- **Safe Testing Procedure:** Send `POST /api/files/public/res-jolly-phonics-decodable-stories-99/purchase` with `{ "buyerEmail": "audit@test.local", "transactionReference": "MOCK_UNVERIFIED_123" }` and assert that no token is returned.

---

### [VERIFY-VKA-02] Teacher Authorization for Student Deletion
- **Finding ID:** `VERIFY-VKA-02`
- **File & Route:** [`backend/src/routes/management.routes.ts`](file:///c:/PROJECTS/xerova%20client%20projects/phonics/viji/viji_kids_academy/backend/src/routes/management.routes.ts#L451-L480) -> `DELETE /api/students/:id`
- **Vulnerable Code Path:**
  The route explicitly includes `'TEACHER'` in `requireRole(['ADMIN', 'SUPER_ADMIN', 'TEACHER'])`. The handler then cascades deletion through attendance, progress, quizzes, assignments, enrollments, the student record, and the underlying user account without checking if the student belongs to any class taught by that teacher.
- **Verification Status:** **CONFIRMED (HIGH)**
- **Security Impact:** Malicious or compromised teacher credentials can permanently delete any student in the academy, destroying their academic records and credentials.
- **Existing vs Missing Tests:**
  - *Existing:* None testing teacher deletion denial.
  - *Missing:* Test asserting that a JWT with `role: 'TEACHER'` receives HTTP 403 on `DELETE /api/students/:id`.
- **Smallest Safe Fix:** Change `requireRole(['ADMIN', 'SUPER_ADMIN', 'TEACHER'])` to `requireRole(['ADMIN', 'SUPER_ADMIN'])`.
- **Fix Dependencies:** None.
- **Safe Testing Procedure:** Execute `DELETE /api/students/mock-id` using a mock teacher JWT and assert HTTP 403 Forbidden.

---

### [VERIFY-VKA-03] CSP `form-action` Incompatibility with PayU Hosted Checkout
- **Finding ID:** `VERIFY-VKA-03`
- **File & Route:** [`backend/src/middleware/securityHeaders.ts`](file:///c:/PROJECTS/xerova%20client%20projects/phonics/viji/viji_kids_academy/backend/src/middleware/securityHeaders.ts#L49) -> `configureSecurityHeaders()`
- **Vulnerable Code Path:**
  Helmet CSP configuration defines `formAction: ["'self'"]`. When `PaymentService.redirectToPayUGateway()` appends a form with `action="https://secure.payu.in/_payment"` and calls `form.submit()`, modern browsers block navigation due to CSP `form-action` restriction.
- **Verification Status:** **CONFIRMED (HIGH)**
- **Security Impact:** Prevents customers from completing checkout; browser cancels navigation to PayU gateway.
- **Existing vs Missing Tests:**
  - *Existing:* Unit tests verify CSP header presence.
  - *Missing:* Test asserting that `form-action` contains PayU gateway origins.
- **Smallest Safe Fix:** Update directive to `formAction: ["'self'", 'https://secure.payu.in', 'https://sandboxsecure.payu.in']`.
- **Fix Dependencies:** None.
- **Safe Testing Procedure:** Make a `GET /api/payments/config` request, inspect the `Content-Security-Policy` header, and verify `form-action` allows PayU URLs.

---

### [VERIFY-VKA-04] PayU Callback Hash Verification & Timing-Safety
- **Finding ID:** `VERIFY-VKA-04`
- **File & Route:** [`backend/src/routes/payment.routes.ts`](file:///c:/PROJECTS/xerova%20client%20projects/phonics/viji/viji_kids_academy/backend/src/routes/payment.routes.ts#L544-L630) & [`backend/src/services/payu.service.ts`](file:///c:/PROJECTS/xerova%20client%20projects/phonics/viji/viji_kids_academy/backend/src/services/payu.service.ts#L54-L100)
- **Vulnerable Code Path:**
  `PayUService.verifyResponseHash` uses standard string equality `calculatedHash.toLowerCase() === response.hash.toLowerCase()` rather than `crypto.timingSafeEqual`. In addition, if `PAYU_MERCHANT_SALT` is empty, it calculates hashes against `"undefined"`.
- **Verification Status:** **CONFIRMED (MEDIUM)**
- **Security Impact:** Cryptographic timing side-channel risk; potential hash validation anomalies if merchant salt is undefined.
- **Existing vs Missing Tests:**
  - *Existing:* `test-payu-integration-flow.ts` tests hash generation.
  - *Missing:* Test validating constant-time verification behavior and empty salt rejection.
- **Smallest Safe Fix:** In `PayUService.verifyResponseHash`, check that `salt` is non-empty and compare buffers using `crypto.timingSafeEqual`.
- **Fix Dependencies:** Affects PayU response handling.
- **Safe Testing Procedure:** Run unit tests with matching and non-matching hashes to verify timing-safe comparison.

---

### [VERIFY-VKA-05] PayU Status Check Blocking Valid Paid-Download Access
- **Finding ID:** `VERIFY-VKA-05`
- **File & Route:** [`backend/src/routes/payment.routes.ts`](file:///c:/PROJECTS/xerova%20client%20projects/phonics/viji/viji_kids_academy/backend/src/routes/payment.routes.ts#L635-L640) & [`#L1221-L1230`](file:///c:/PROJECTS/xerova%20client%20projects/phonics/viji/viji_kids_academy/backend/src/routes/payment.routes.ts#L1221-L1230)
- **Vulnerable Code Path:**
  In `POST /api/payments/payu/response`, the record status is updated: `sub.status = isSuccess ? 'VERIFIED' : 'REJECTED'`, but `sub.verifiedBy` is left `undefined`. In `GET /api/payments/status/:reference`, line 1222 evaluates `const isUnverifiedGateway = sub.paymentMethod === 'ONLINE_GATEWAY' && (!sub.verifiedBy || sub.verifiedBy.includes('Auto-Verified'))`. Because `sub.verifiedBy` is undefined, `isUnverifiedGateway` is `true`, returning HTTP 403 `PAYMENT_VERIFICATION_REQUIRED`.
- **Verification Status:** **CONFIRMED (MEDIUM)**
- **Security Impact:** False-positive payment lock. Legitimate paying customers are blocked from receiving their purchase download token.
- **Existing vs Missing Tests:**
  - *Existing:* Storage service tests.
  - *Missing:* Regression test verifying that querying status after successful PayU callback yields 200 with download token.
- **Smallest Safe Fix:** In `payment.routes.ts` line 638, set `sub.verifiedBy = 'PAYU_GATEWAY'`.
- **Fix Dependencies:** Directly tied to `POST /payu/response` and `GET /status/:reference`.
- **Safe Testing Procedure:** Create a mock pending submission with `ONLINE_GATEWAY`, post a valid simulated PayU callback to `/payu/response`, then query `GET /status/:reference` and assert HTTP 200 with valid download token.

---

### [VERIFY-VKA-06] Weak Password Requirement in Password Reset Flow
- **Finding ID:** `VERIFY-VKA-06`
- **File & Route:** [`backend/src/routes/auth.routes.ts`](file:///c:/PROJECTS/xerova%20client%20projects/phonics/viji/viji_kids_academy/backend/src/routes/auth.routes.ts#L97-L100) -> `POST /api/auth/reset-password`
- **Vulnerable Code Path:**
  `resetPasswordSchema` specifies `newPassword: z.string().min(6)`, whereas `passwordPolicySchema` enforces 8 characters, uppercase, lowercase, and numbers/symbols.
- **Verification Status:** **CONFIRMED (MEDIUM)**
- **Security Impact:** Policy bypass allowing users to downgrade their account password to an insecure 6-character string.
- **Existing vs Missing Tests:**
  - *Existing:* Unit tests on `passwordPolicySchema`.
  - *Missing:* Test asserting that `POST /api/auth/reset-password` rejects weak passwords (e.g. `simple`).
- **Smallest Safe Fix:** Replace `z.string().min(6)` with `passwordPolicySchema` in `resetPasswordSchema`.
- **Fix Dependencies:** None.
- **Safe Testing Procedure:** Submit `POST /api/auth/reset-password` with `"newPassword": "123456"` and verify HTTP 400 validation error.

---

### [VERIFY-VKA-07] Teacher Permissions for Deleting Administrative Notices
- **Finding ID:** `VERIFY-VKA-07`
- **File & Route:** [`backend/src/routes/management.routes.ts`](file:///c:/PROJECTS/xerova%20client%20projects/phonics/viji/viji_kids_academy/backend/src/routes/management.routes.ts#L986-L998) -> `DELETE /api/notices/:id`
- **Vulnerable Code Path:**
  `managementRouter.delete('/notices/:id')` specifies `requireRole(['ADMIN', 'SUPER_ADMIN', 'TEACHER'])`. Notices have no author field in Prisma, allowing teachers to delete notices created by admins.
- **Verification Status:** **CONFIRMED (MEDIUM)**
- **Security Impact:** Unauthorized deletion of administrative announcements by teachers.
- **Existing vs Missing Tests:**
  - *Existing:* None.
  - *Missing:* Test verifying that `TEACHER` role receives HTTP 403 on notice deletion.
- **Smallest Safe Fix:** Remove `'TEACHER'` from `requireRole(['ADMIN', 'SUPER_ADMIN'])`.
- **Fix Dependencies:** None.
- **Safe Testing Procedure:** Call `DELETE /api/notices/test-notice-id` with a teacher JWT and assert HTTP 403.

---

### [VERIFY-VKA-08] Admin and Super Admin Privilege Escalation
- **Finding ID:** `VERIFY-VKA-08`
- **File & Route:** [`backend/src/middleware/rbac.ts`](file:///c:/PROJECTS/xerova%20client%20projects/phonics/viji/viji_kids_academy/backend/src/middleware/rbac.ts#L58-L60) & [`backend/src/routes/rbac.routes.ts`](file:///c:/PROJECTS/xerova%20client%20projects/phonics/viji/viji_kids_academy/backend/src/routes/rbac.routes.ts#L82-L150)
- **Vulnerable Code Path:**
  `ADMIN` is granted all permissions in `ROLE_PERMISSIONS`, including `MANAGE_USERS`. In `PATCH /admin/users/:id/role` and `DELETE /admin/users/:id`, only self-modification is checked (`req.user?.id === id`). An `ADMIN` can promote any other user to `SUPER_ADMIN`, demote an existing `SUPER_ADMIN`, or delete a `SUPER_ADMIN` account.
- **Verification Status:** **CONFIRMED (MEDIUM)**
- **Security Impact:** Vertical privilege escalation; an administrative account can take over or delete the super administrator.
- **Existing vs Missing Tests:**
  - *Existing:* Cross-role matrix tests.
  - *Missing:* Test verifying that an `ADMIN` cannot assign `SUPER_ADMIN` role or modify/delete a `SUPER_ADMIN` user.
- **Smallest Safe Fix:** In `PATCH /admin/users/:id/role` and `DELETE /admin/users/:id`, verify that if the target user is `SUPER_ADMIN` or the new role is `SUPER_ADMIN`, `req.user.role === 'SUPER_ADMIN'`.
- **Fix Dependencies:** RBAC user management routes.
- **Safe Testing Procedure:** Issue `PATCH /api/admin/users/:id/role` using an `ADMIN` token attempting to set `role: 'SUPER_ADMIN'` and assert HTTP 403.

---

### [VERIFY-VKA-09] Student and Parent IDOR in Monthly Attendance API
- **Finding ID:** `VERIFY-VKA-09`
- **File & Route:** [`backend/src/routes/attendance.routes.ts`](file:///c:/PROJECTS/xerova%20client%20projects/phonics/viji/viji_kids_academy/backend/src/routes/attendance.routes.ts#L14-L38) -> `GET /api/attendance/monthly`
- **Vulnerable Code Path:**
  `GET /monthly` only requires `authenticateToken`. It extracts `studentId` from `req.query`. If omitted, it returns all students' attendance records for the month. If provided, it does not verify whether the student belongs to the caller.
- **Verification Status:** **CONFIRMED (MEDIUM)**
- **Security Impact:** IDOR / BOLA exposing student attendance data to other students and parents.
- **Existing vs Missing Tests:**
  - *Existing:* `test-attendance-suite.ts` tests `GET /students/:studentId` for IDOR.
  - *Missing:* Test verifying that students cannot call `GET /monthly` without filtering to their own ID.
- **Smallest Safe Fix:** Add role verification: if `role === 'STUDENT'`, force `studentId = context.studentProfileId`; if `role === 'PARENT'`, ensure `studentId` belongs to `context.childrenIds`; only `TEACHER` and `ADMIN` may query without `studentId`.
- **Fix Dependencies:** Attendance tracker.
- **Safe Testing Procedure:** Call `GET /api/attendance/monthly` with a student JWT and verify that records for other students are withheld.

---

### [VERIFY-VKA-10] Cloudflare Workers Rate-Limiting Bypass
- **Finding ID:** `VERIFY-VKA-10`
- **File & Route:** [`backend/src/middleware/rateLimiter.ts`](file:///c:/PROJECTS/xerova%20client%20projects/phonics/viji/viji_kids_academy/backend/src/middleware/rateLimiter.ts#L20-L32) -> `createLimiter()`
- **Vulnerable Code Path:**
  When `CF_WORKER=true`, `isEdgeWorker` evaluates to `true`. `createLimiter` returns `(_req, _res, next) => next()`, bypassing all application-level rate limiting on login, password resets, and file downloads.
- **Verification Status:** **CONFIRMED (ARCHITECTURAL BEHAVIOR)**
- **Security Impact:** Leaves the application vulnerable to volumetric credential stuffing and brute force at the edge unless Cloudflare WAF rate limiting is active.
- **Existing vs Missing Tests:**
  - *Existing:* Unit tests in local Node.js mode.
  - *Missing:* Cloudflare WAF rule verification.
- **Smallest Safe Fix:** Ensure Cloudflare WAF zone rate-limiting rules are documented and enabled in CD deployment checklist.
- **Fix Dependencies:** Cloudflare zone settings.
- **Safe Testing Procedure:** Check worker configuration variables and edge headers.

---

### [VERIFY-VKA-11] Forgot-Password User Enumeration
- **Finding ID:** `VERIFY-VKA-11`
- **File & Route:** [`backend/src/routes/auth.routes.ts`](file:///c:/PROJECTS/xerova%20client%20projects/phonics/viji/viji_kids_academy/backend/src/routes/auth.routes.ts#L1318-L1324) -> `POST /api/auth/forgot-password`
- **Vulnerable Code Path:**
  If the email is not in the database, it returns HTTP 404 with `"This email address is not registered with our academy"`, whereas existing emails receive HTTP 200.
- **Verification Status:** **CONFIRMED (LOW)**
- **Security Impact:** User enumeration; attackers can verify whether target email addresses belong to academy users.
- **Existing vs Missing Tests:**
  - *Existing:* Password reset dispatch tests.
  - *Missing:* Anti-enumeration test asserting consistent response on unknown emails.
- **Smallest Safe Fix:** Return HTTP 200 with generic message `"If your email is registered, you will receive a password reset link."`.
- **Fix Dependencies:** None.
- **Safe Testing Procedure:** Send `POST /api/auth/forgot-password` with `"email": "nonexistent@example.com"` and assert HTTP 200.

---

### [VERIFY-VKA-12] Fallback JWT Secrets and Production Startup Behavior
- **Finding ID:** `VERIFY-VKA-12`
- **File & Route:** [`backend/src/server.ts`](file:///c:/PROJECTS/xerova%20client%20projects/phonics/viji/viji_kids_academy/backend/src/server.ts#L31-L36) & multiple route files
- **Vulnerable Code Path:**
  In `server.ts`, if `JWT_SECRET` is unset in production, it logs a warning instead of halting. Different route files hardcode different fallback secrets (`secure_jwt_secret_key_2026` vs `viji_phonics_academy_secure_jwt_secret_key_2026_xyz`).
- **Verification Status:** **CONFIRMED (LOW)**
- **Security Impact:** Known static keys could be exploited to forge tokens if `JWT_SECRET` is omitted from production environment variables.
- **Existing vs Missing Tests:**
  - *Existing:* None testing fail-fast termination.
  - *Missing:* Test verifying server startup failure when `JWT_SECRET` is missing in production mode.
- **Smallest Safe Fix:** In `server.ts`, terminate process (`process.exit(1)`) if `process.env.NODE_ENV === 'production'` and `!process.env.JWT_SECRET`.
- **Fix Dependencies:** Server initialization.
- **Safe Testing Procedure:** Run startup check script with `NODE_ENV=production` and empty `JWT_SECRET` and verify process exit code 1.

---

## 3. Additional Vulnerabilities Discovered During Code Inspection

### [VERIFY-VKA-13] Unscoped Private File Download & Media Streaming for Students & Parents (BOLA / IDOR)
- **Finding ID:** `VERIFY-VKA-13`
- **File & Route:** [`backend/src/routes/file.routes.ts`](file:///c:/PROJECTS/xerova%20client%20projects/phonics/viji/viji_kids_academy/backend/src/routes/file.routes.ts#L968-L1009) & [`#L1078-L1083`](file:///c:/PROJECTS/xerova%20client%20projects/phonics/viji/viji_kids_academy/backend/src/routes/file.routes.ts#L1078-L1083) -> `GET /api/files/:id/download` & `GET /api/files/:id/stream`
- **Vulnerable Code Path:**
  ```typescript
  } else if (role === 'STUDENT') {
    // Student must be enrolled in the course
    if (file.courseId && !context.enrolledCourseIds?.includes(file.courseId)) {
      res.status(403).json({ success: false, code: 'ENROLLMENT_REQUIRED', ... });
      return;
    }
  ```
  When an administrator uploads a private file (e.g. administrative report, internal syllabus, financial audit) with `isPrivate: true` and `courseId: null`, `file.courseId` is `null`. The check `if (file.courseId && ...)` evaluates to `false`. If `allowDownload` is true and `lesson` is null, the server proceeds to stream the private administrative file directly to the student or parent! The identical logic flaw exists in `GET /:id/stream` (lines 1078–1083).
- **Verification Status:** **NEW CONFIRMED VULNERABILITY (HIGH)**
- **Security Impact:** Broken Object Level Authorization (BOLA). Any student or parent can download private administrative documents or media that are not scoped to a course.
- **Smallest Safe Fix:** In `GET /:id/download` and `GET /:id/stream`, if `file.isPrivate === true` and `!file.courseId`, allow access ONLY to `['SUPER_ADMIN', 'ADMIN']` or the uploader (`file.uploaderId === req.user.id`).
- **Fix Dependencies:** File download and streaming endpoints.
- **Safe Testing Procedure:** Upload a mock private file without course ID as admin, then call `GET /api/files/:id/download` using a student JWT and assert HTTP 403 Forbidden.

---

### [VERIFY-VKA-14] Unfiltered Fallback Exposure of Live Class Meeting Links
- **Finding ID:** `VERIFY-VKA-14`
- **File & Route:** [`backend/src/routes/liveClass.routes.ts`](file:///c:/PROJECTS/xerova%20client%20projects/phonics/viji/viji_kids_academy/backend/src/routes/liveClass.routes.ts#L267-L272) -> `GET /api/live-classes`
- **Vulnerable Code Path:**
  ```typescript
  } catch {
    console.warn('Database query unavailable for live classes, returning fallback classes');
    const { devFallbackStore } = await import('../utils/devFallbackStore');
    const { timeFilter, status } = req.query as any;
    res.json({ success: true, data: devFallbackStore.getClasses(timeFilter, status) });
  }
  ```
  If the database connection experiences a temporary glitch or cold timeout, the fallback handler returns all classes from `devFallbackStore` with meeting URLs to any student or parent without role-based enrollment filtering.
- **Verification Status:** **NEW CONFIRMED VULNERABILITY (LOW/MEDIUM)**
- **Security Impact:** Information disclosure of meeting URLs during database failover.
- **Smallest Safe Fix:** Apply role and enrollment filtering in the fallback block matching the main query handler.
- **Fix Dependencies:** Live class routes.
- **Safe Testing Procedure:** Query `GET /api/live-classes` with database disconnected using a student JWT and verify that only enrolled course classes are returned.

---

## 4. Summary & Recommended Remediation Order

### 1. Confirmed Vulnerabilities Requiring Immediate Attention:
1. **`VERIFY-VKA-01` (CRITICAL):** Unauthenticated paid material bypass via `POST /api/files/public/:id/purchase`.
2. **`VERIFY-VKA-02` (HIGH):** Unauthorized student cascade deletion permitted for teachers.
3. **`VERIFY-VKA-03` (HIGH):** CSP `form-action 'self'` blocking PayU hosted payment form redirection.
4. **`VERIFY-VKA-13` (HIGH - NEW):** Unscoped private file download and streaming access for students and parents.
5. **`VERIFY-VKA-05` (MEDIUM):** PayU status check logic blocking paid download tokens for genuine PayU buyers.

### 2. Findings That No Longer Apply:
- **None.** All 12 reported findings were verified to currently exist in the active codebase.

### 3. Additional Vulnerabilities Discovered:
- **`VERIFY-VKA-13` (HIGH):** Unscoped private file download access for students and parents (BOLA).
- **`VERIFY-VKA-14` (LOW/MEDIUM):** Unfiltered fallback exposure of live classes during database disconnect.

### 4. Recommended Remediation Order:
1. **Step 1 (Critical & High Authorization Fixes):**
   - Remediate `VERIFY-VKA-01` (Lock down or eliminate token issuance on unauthenticated purchase endpoint).
   - Remediate `VERIFY-VKA-02` (Remove `TEACHER` from student deletion route).
   - Remediate `VERIFY-VKA-13` (Prevent students/parents from downloading unassigned private files).
   - Remediate `VERIFY-VKA-03` (Allow `https://secure.payu.in` and `https://sandboxsecure.payu.in` in CSP `formAction`).
2. **Step 2 (Payment & Business Logic Hardening):**
   - Remediate `VERIFY-VKA-05` (Set `sub.verifiedBy = 'PAYU_GATEWAY'` on PayU return).
   - Remediate `VERIFY-VKA-04` (Enforce timing-safe reverse hash check and validate non-empty salt).
3. **Step 3 (Role Hierarchy & IDOR Defense):**
   - Remediate `VERIFY-VKA-08` (Enforce `SUPER_ADMIN` requirement for admin privilege management).
   - Remediate `VERIFY-VKA-07` (Restrict notice deletion to `ADMIN` and `SUPER_ADMIN`).
   - Remediate `VERIFY-VKA-09` (Add student/parent ownership verification to `GET /api/attendance/monthly`).
4. **Step 4 (Authentication & Configuration Hardening):**
   - Remediate `VERIFY-VKA-06` (Enforce `passwordPolicySchema` on password resets).
   - Remediate `VERIFY-VKA-11` (Prevent user enumeration on forgot password).
   - Remediate `VERIFY-VKA-12` (Fail fast in production if `JWT_SECRET` is unset).
   - Remediate `VERIFY-VKA-14` (Scope live class fallback queries).

### 5. Existing Tests to Run Before Remediation:
Before modifying any files in the remediation phase, execute the clean baseline test suites:
```powershell
# 1. Run unit security test suite
npm --prefix viji_kids_academy/backend run test:unit

# 2. Run frontend unit security test suite
npm --prefix viji_kids_academy test
```
Both test suites currently pass at 100% (36/36 and 7/7) and will serve as the regression baseline.

---

## 5. Remediation Status & Verification Evidence

### 5.1 Remediation Actions Implemented:
1. **`VERIFY-VKA-01` (CRITICAL - Resolved): Unauthenticated Paid-Material Bypass**
   - **File Modified:** [`backend/src/routes/file.routes.ts`](file:///c:/PROJECTS/xerova%20client%20projects/phonics/viji/viji_kids_academy/backend/src/routes/file.routes.ts)
   - **Changes:**
     - Refactored `POST /api/files/public/:id/purchase` to eliminate unconditional token issuance and automatic `COMPLETED` payment creation.
     - Enforced 4-point server-side validation:
       1. Status check: Only `VERIFIED` (in fallback store) or `COMPLETED` (in database) grants access. `PENDING`, `PENDING_VERIFICATION`, `REJECTED`, or unverified records return 402/403 with NO token.
       2. Item association check: Verified reference must match the requested `file.id` or cart order containing this resource. Tampered/cross-item references return HTTP 403 `PAYMENT_ITEM_MISMATCH`.
       3. Amount & currency check: Amount must be `>= file.price` in INR. Underpaid references return HTTP 403 `PAYMENT_AMOUNT_INSUFFICIENT`.
       4. Buyer identity binding: If `buyerEmail` is provided, it must match the email on the payment record (case-insensitive) to prevent cross-user UTR hijacking. Mismatch returns HTTP 403 `PAYMENT_USER_MISMATCH`.
     - Free study materials (`file.price <= 0`) continue to download freely without requiring payment.
     - Refactored `GET /api/files/public/:id/download` to verify JWT signature, file binding, expiration, and actively reject downloads if the referenced transaction was subsequently marked `REJECTED`.
   - **Frontend Modified:** [`src/services/resourceService.ts`](file:///c:/PROJECTS/xerova%20client%20projects/phonics/viji/viji_kids_academy/src/services/resourceService.ts)
     - Removed client-side mock fallback token generator (`token_${Date.now()}_${id}`). Propagates server verification responses directly so users see accurate verification status without granting premature access.

2. **`VERIFY-VKA-04` (MEDIUM - Resolved): PayU Reverse Hash Hardening**
   - **File Modified:** [`backend/src/services/payu.service.ts`](file:///c:/PROJECTS/xerova%20client%20projects/phonics/viji/viji_kids_academy/backend/src/services/payu.service.ts)
   - **Changes:**
     - Added strict guard rejecting empty/missing merchant salts.
     - Added strict guard rejecting empty/missing response hashes.
     - Replaced standard string comparison with `crypto.timingSafeEqual` after buffer length verification to mitigate timing attacks.

3. **`VERIFY-VKA-05` (MEDIUM - Resolved): PayU Gateway Verification Binding**
   - **File Modified:** [`backend/src/routes/payment.routes.ts`](file:///c:/PROJECTS/xerova%20client%20projects/phonics/viji/viji_kids_academy/backend/src/routes/payment.routes.ts)
   - **Changes:**
     - In `POST ['/payu/response', '/payu/verify']`, explicitly assigned `sub.verifiedBy = 'PAYU_GATEWAY'` on verified success.
     - Ensured `GET /api/payments/status/:reference` recognizes authentic PayU gateway verification and does not block verified paying users.
     - Added `reason=HASH_TAMPERED` to failure redirect parameters.

4. **`VERIFY-VKA-02` (HIGH - Resolved): Teacher Privilege Restriction (Student Deletion)**
   - **File Modified:** [`backend/src/routes/management.routes.ts`](file:///c:/PROJECTS/xerova%20client%20projects/phonics/viji/viji_kids_academy/backend/src/routes/management.routes.ts)
   - **Changes:**
     - Restricted `DELETE /api/students/:id` to `requireRole(['ADMIN', 'SUPER_ADMIN'])`, completely revoking teacher deletion privileges.
     - Scoped `GET /api/students` and `PATCH /api/students/:id` when called by `TEACHER` to only students enrolled in courses taught by that teacher using `verifyStudentAccess`.

5. **`VERIFY-VKA-07` (MEDIUM - Resolved): Teacher Privilege Restriction (Notice Deletion)**
   - **File Modified:** [`backend/src/routes/management.routes.ts`](file:///c:/PROJECTS/xerova%20client%20projects/phonics/viji/viji_kids_academy/backend/src/routes/management.routes.ts)
   - **Changes:**
     - Restricted `DELETE /api/notices/:id` to `requireRole(['ADMIN', 'SUPER_ADMIN'])`, preventing teachers from deleting administrative notices.

6. **`VERIFY-VKA-08` (HIGH - Resolved): Admin & Super Admin Privilege Escalation Defense**
   - **Files Modified:** [`backend/src/routes/rbac.routes.ts`](file:///c:/PROJECTS/xerova%20client%20projects/phonics/viji/viji_kids_academy/backend/src/routes/rbac.routes.ts), [`backend/src/routes/management.routes.ts`](file:///c:/PROJECTS/xerova%20client%20projects/phonics/viji/viji_kids_academy/backend/src/routes/management.routes.ts)
   - **Changes:**
     - In `PATCH /admin/users/:id/role`: Blocked non-SuperAdmins from assigning the `SUPER_ADMIN` role (`HTTP 403 PRIVILEGE_ESCALATION_FORBIDDEN`).
     - Blocked non-SuperAdmins from modifying any `SUPER_ADMIN` or `ADMIN` user account (`HTTP 403`).
     - Blocked administrators from modifying their own role (`HTTP 400 CANNOT_MODIFY_OWN_ROLE`).
     - In `DELETE /admin/users/:id`: Blocked non-SuperAdmins from deleting `SUPER_ADMIN` or `ADMIN` accounts (`HTTP 403`).
     - In `PATCH /users/:userId/status`: Blocked non-SuperAdmins from deactivating `SUPER_ADMIN` accounts and prevented self-deactivation (`HTTP 403`).

7. **`VERIFY-VKA-09` (HIGH - Resolved): Attendance API Scoping & IDOR Defense**
   - **File Modified:** [`backend/src/routes/attendance.routes.ts`](file:///c:/PROJECTS/xerova%20client%20projects/phonics/viji/viji_kids_academy/backend/src/routes/attendance.routes.ts)
   - **Changes:**
     - In `GET /api/attendance/monthly`: Enforced strict role-based data filtering:
       - `STUDENT`: Restricted to own `studentId`. Explicit parameter mismatch returns `HTTP 403 IDOR_VIOLATION`. Unscoped query filters to only student's own records.
       - `PARENT`: Restricted to linked children (`context.linkedStudentIds`). Querying an unlinked student returns `HTTP 403 IDOR_VIOLATION`. Unscoped query filters to only linked children.
       - `TEACHER`: Restricted to students enrolled in courses taught by the teacher. Querying unauthorized student returns `HTTP 403 IDOR_VIOLATION`. Unscoped query filters to authorized students.
     - In `POST /api/attendance/monthly`: Enforced `verifyStudentAccess` when teacher marks attendance, rejecting cross-course updates with `HTTP 403 BOLA_VIOLATION`.

8. **`VERIFY-VKA-13` (HIGH - Resolved): Private File Download Boundary Defense**
   - **Files Modified:** [`backend/src/routes/file.routes.ts`](file:///c:/PROJECTS/xerova%20client%20projects/phonics/viji/viji_kids_academy/backend/src/routes/file.routes.ts), [`backend/src/utils/devFallbackStore.ts`](file:///c:/PROJECTS/xerova%20client%20projects/phonics/viji/viji_kids_academy/backend/src/utils/devFallbackStore.ts)
   - **Changes:**
     - In `GET /api/files/:id/download`: Enforced course enrollment checks for students and parents before downloading private or course-associated materials (`HTTP 403 ENROLLMENT_REQUIRED`).
     - Verified teacher assignment boundaries (`HTTP 403 DOWNLOAD_FORBIDDEN`).
     - Allowed legitimate Administrator and Super Administrator downloads (`HTTP 200/302`).

9. **`VERIFY-VKA-03` (HIGH - Resolved): Content Security Policy form-action for PayU**
   - **File Modified:** [`backend/src/middleware/securityHeaders.ts`](file:///c:/PROJECTS/xerova%20client%20projects/phonics/viji/viji_kids_academy/backend/src/middleware/securityHeaders.ts)
   - **Changes:**
     - Updated `formAction` directive to include `'https://secure.payu.in'`, `'https://sandboxsecure.payu.in'`, and `'https://test.payu.in'`.
     - Preserves all other CSP restrictions (`frameAncestors: ["'none'"]`, `defaultSrc: ["'self'"]`, `objectSrc: ["'none'"]`).

10. **PayU Order, Callback & Replay Defense Hardening:**
   - **File Modified:** [`backend/src/routes/payment.routes.ts`](file:///c:/PROJECTS/xerova%20client%20projects/phonics/viji/viji_kids_academy/backend/src/routes/payment.routes.ts)
   - **Changes:**
     - Derived all item fees strictly from server-side catalog and store records (`resolveItemFee`), rejecting arbitrary client-supplied custom prices.
     - Validated transaction existence before processing callbacks (`TRANSACTION_NOT_FOUND`).
     - Enforced server-side amount integrity check against stored order amounts (`AMOUNT_MISMATCH`).
     - Enforced order item association check (`ITEM_MISMATCH`).
     - Added duplicate callback / replay defense: already-verified payments return existing confirmation without re-executing state changes or creating duplicate records (`PAYU_DUPLICATE_CALLBACK_IGNORED`).
     - Fixed `GET /api/payments/status/:reference` to reliably recognize authentic PayU verified records, merge fallback and database metadata, and grant download tokens only to verified purchasers.

### 5.2 Automated Security Regression Test Suites:

#### Suite A: Paid Material Purchase Security
[`backend/tests/test-paid-material-purchase-security.ts`](file:///c:/PROJECTS/xerova%20client%20projects/phonics/viji/viji_kids_academy/backend/tests/test-paid-material-purchase-security.ts)
- Command: `npx tsx tests/test-paid-material-purchase-security.ts`
- Result: **50/50 Passed (100%)**

#### Suite B: RBAC & Data-Ownership Security
[`backend/tests/test-rbac-ownership-security.ts`](file:///c:/PROJECTS/xerova%20client%20projects/phonics/viji/viji_kids_academy/backend/tests/test-rbac-ownership-security.ts)
- Command: `npx tsx tests/test-rbac-ownership-security.ts`
- Result: **26/26 Passed (100%)**

#### Suite C: PayU Integration & Security Flow
[`backend/tests/test-payu-integration-flow.ts`](file:///c:/PROJECTS/xerova%20client%20projects/phonics/viji/viji_kids_academy/backend/tests/test-payu-integration-flow.ts)
- Command: `npx tsx tests/test-payu-integration-flow.ts`
- Result: **39/39 Passed (100%)**
- Validated:
  - CSP `form-action` allows PayU checkout URLs
  - Server-side amount derivation in `create-order`
  - Rejection of client-supplied price manipulation
  - Authentic callback verification and download token generation
  - Replayed / duplicate callback idempotency (`duplicate=1`)
  - Forged / tampered hash rejection (`HASH_TAMPERED`)
  - Unrecognized transaction ID rejection (`TRANSACTION_NOT_FOUND`)
  - Underpaid / amount mismatch rejection (`AMOUNT_MISMATCH`)
  - Item mismatch rejection (`ITEM_MISMATCH`)
  - Failed / cancelled payment callback handling (no tokens issued)
  - Status endpoint polling for verified vs failed transactions

### 5.3 Baseline Test Suite Execution:
- **Backend Unit Security:** `npm --prefix viji_kids_academy/backend run test:unit` -> **36/36 passed (100%)**
- **PayU End-to-End Flow:** `npx tsx tests/test-payu-integration-flow.ts` -> **39/39 passed (100%)**
- **Paid Material Security:** `npx tsx tests/test-paid-material-purchase-security.ts` -> **50/50 passed (100%)**
- **RBAC & Ownership Security:** `npx tsx tests/test-rbac-ownership-security.ts` -> **26/26 passed (100%)**
- **Frontend Security Suite:** `npm --prefix viji_kids_academy test` -> **7/7 passed (100%)**
- **Total Combined Automated Security Checks:** **158/158 passed (100%)**
