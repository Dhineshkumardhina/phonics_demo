# SECURITY REMEDIATION REPORT — PHASE 5: PAYMENT WEBHOOK HARDENING & INTEGRITY PROTECTION

**Target Application:** Viji Phonics Academy (`backend/src/routes/paymentWebhook.routes.ts`)  
**Remediation Date:** October 17, 2026  
**Vulnerability Reference:** `VULN-AUDIT-07` in `SECURITY_AUDIT_INITIAL.md`  
**Security Standard Alignment:** OWASP ASVS V13 (API & Webhook Security), OWASP Top 10 (A05:2021 Security Misconfiguration & A04:2021 Insecure Design)

---

## 1. Executive Summary

During the initial comprehensive security audit (`SECURITY_AUDIT_INITIAL.md`), the payment webhook handler in `backend/src/routes/paymentWebhook.routes.ts` was found to possess a hardcoded fallback signing secret:
```typescript
const WEBHOOK_SECRET = process.env.PAYMENT_WEBHOOK_SECRET || 'viji_phonics_webhook_secret_default_key_2026';
```
If deployed to production or staging without explicitly setting `PAYMENT_WEBHOOK_SECRET`, an attacker possessing the publicly visible fallback key could forge valid HMAC-SHA256 signatures, potentially manipulating order statuses or synthesizing payment completions.

Furthermore, because the academy does **not** currently possess an active, verified live Razorpay merchant account, any simulated or automated webhook processing that could alter payment records presents an inherent integrity risk.

**Phase 5 remediation successfully:**
1. Completely removed the hardcoded fallback secret `viji_phonics_webhook_secret_default_key_2026`.
2. Implemented strict fail-closed validation (`getWebhookSecret()`), returning HTTP 503 `WEBHOOK_NOT_CONFIGURED` if an explicitly provisioned signing secret (minimum 16 characters) is absent.
3. Hardened HMAC-SHA256 signature verification using exact raw request bytes, 64-character hexadecimal format validation, and `crypto.timingSafeEqual` constant-time buffer comparison.
4. Enforced strict HTTP status codes: HTTP 401 `MISSING_SIGNATURE` for unsigned requests; HTTP 403 `INVALID_SIGNATURE` for malformed, truncated, or cryptographically invalid signatures.
5. Shielded manual UPI and Bank Transfer payments from external webhook interference: any webhook attempt referencing a manual payment is barred with HTTP 403 `CANNOT_OVERRIDE_MANUAL_PAYMENT` and logged to the security audit trail.
6. Enforced a fail-closed gateway integration policy: while live merchant keys (`RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`) remain unconfigured, automated webhook completions are disabled, returning HTTP 501 `GATEWAY_NOT_INTEGRATED`.
7. Implemented backend amount integrity verification (HTTP 400 `AMOUNT_MISMATCH`) and idempotent replayed delivery handling (HTTP 200 `IDEMPOTENT_DELIVERY`).
8. Verified all protections with 28 automated Phase 5 tests and re-verified 59 manual payment tests with zero regressions.

---

## 2. Files Modified & Added

| File Path | Description of Changes |
| :--- | :--- |
| `backend/src/routes/paymentWebhook.routes.ts` | Complete rewrite and security hardening: eliminated default secret fallback, added fail-closed secret validation, timing-safe HMAC verification, manual payment shielding, gateway integration guard, and idempotency logic. |
| `backend/tests/test-security-hardening-suite.ts` | Replaced legacy fallback secret assertion with dynamically generated cryptographic test secret; verified timing-safe HMAC checks. |
| `backend/tests/test-phase5-webhook-security.ts` | **(New File)** Comprehensive 28-assertion test suite validating secret fail-closed logic, unsigned/malformed/forged signature rejections, manual payment hijack defense, amount integrity, idempotency, and download token locking. |
| `backend/tests/run-all-tests.ts` | Registered Phase 5 Webhook Security Suite in the consolidated test runner. |
| `backend/package.json` | Added `npm run test:phase5` command mapping to `tsx tests/test-phase5-webhook-security.ts`. |
| `SECURITY_AUDIT_INITIAL.md` | Updated `VULN-AUDIT-07` status in summary registry and detailed findings to Resolved in Phase 5. |

---

## 3. Detailed Technical Remediation

### 3.1 Elimination of Insecure Default Fallback Secrets

The hardcoded string `viji_phonics_webhook_secret_default_key_2026` has been completely eliminated from the production path. The function `getWebhookSecret()` enforces the following rules:

```typescript
function getWebhookSecret(): string | null {
  const secret = process.env.PAYMENT_WEBHOOK_SECRET;
  if (!secret || typeof secret !== 'string') {
    return null;
  }
  const trimmed = secret.trim();
  if (
    trimmed === '' ||
    trimmed === 'viji_phonics_webhook_secret_default_key_2026' ||
    trimmed.length < 16
  ) {
    return null;
  }
  return trimmed;
}
```

- If `PAYMENT_WEBHOOK_SECRET` is unset, empty, set to the legacy fallback string, or shorter than 16 characters, `getWebhookSecret()` returns `null`.
- When `null`, the endpoint immediately records an audit event and fails closed with HTTP 503 `WEBHOOK_NOT_CONFIGURED`.
- Error responses and audit logs never disclose the secret string or internal configuration details.

### 3.2 Strengthened Cryptographic HMAC-SHA256 Signature Verification

The webhook signature verification logic in `verifyWebhookSignature()` was upgraded:

1. **Header Validation:** Accepts `x-razorpay-signature`, `x-webhook-signature`, or `x-signature`. Missing signatures immediately return HTTP 401 `MISSING_SIGNATURE`.
2. **Format Enforcement:** Strict regex validation `/^[0-9a-fA-F]{64}$/` ensures the signature is exactly 64 hexadecimal characters, rejecting malformed, truncated, or non-hex input with HTTP 403 `INVALID_SIGNATURE`.
3. **Raw Byte Hashing:** Uses `req.rawBody` (Buffer preserved by Express `body-parser` `verify` callback) or exact raw payload string. JSON re-serialization differences cannot invalidate legitimate signatures.
4. **Timing-Safe Comparison:** Compares the computed digest with the incoming signature using `crypto.timingSafeEqual(computedBuf, signatureBuf)` after verifying equal buffer lengths, completely mitigating side-channel timing attacks.

### 3.3 Protection Against Unauthorized Payment Approval & Hijacking

1. **No Live Gateway Pretext:** The system explicitly acknowledges that a live Razorpay merchant account is not currently configured. Any attempt to send a webhook that would transition an online payment without live merchant credentials (`RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`) returns HTTP 501 `GATEWAY_NOT_INTEGRATED`. Fake payment-success events are never generated.
2. **Shielding Manual UPI & Bank Transfer Payments:** Manual payments (`provider: 'MANUAL'`, `provider: 'BANK_TRANSFER'`, `paymentMethod: 'MANUAL_UPI'`, `paymentMethod: 'MANUAL_BANK'`) can **only** be verified by an authenticated academy administrator via `PATCH /api/admin/payments/:id/verify`. If an external webhook payload specifies a manual payment ID, reference number, or UTR, the server immediately rejects the request with HTTP 403 `CANNOT_OVERRIDE_MANUAL_PAYMENT` and records a security audit log.
3. **Amount & Currency Integrity:** If a webhook event specifies an amount, the server normalizes the units (handling standard paise minor units vs. rupees) and compares it against `existingPayment.amount`. Any discrepancy immediately aborts processing with HTTP 400 `AMOUNT_MISMATCH`.
4. **Idempotency & Replay Defense:** If a payment has already reached `COMPLETED` status, repeated webhook deliveries return HTTP 200 `IDEMPOTENT_DELIVERY` without duplicating enrollment records, regenerating tokens, or mutating state.

---

## 4. Verification & Testing

### 4.1 Phase 5 Webhook Security Test Suite (`test-phase5-webhook-security.ts`)

A dedicated test suite was created and executed against an isolated ephemeral HTTP server with Neon PostgreSQL:

```
=================================================================
  VIJI PHONICS ACADEMY — PHASE 5 WEBHOOK SECURITY SUITE          
=================================================================

--- 1. Missing Webhook Signature Header Defense ---
  ✅ PASS: Unsigned webhook request rejected with 401 Unauthorized
  ✅ PASS: Returns explicit MISSING_SIGNATURE error code
  ✅ PASS: Error response does not leak secret configuration

--- 2. Unconfigured Webhook Secret Fail-Closed Behavior ---
  ✅ PASS: Unconfigured webhook strictly fails closed with 503 Service Unavailable
  ✅ PASS: Returns WEBHOOK_NOT_CONFIGURED code
  ✅ PASS: Hardcoded default fallback secret rejected and fails closed (503)

--- 3. Malformed Signature Format Defense ---
  ✅ PASS: Non-hex signature rejected with 403 Forbidden
  ✅ PASS: Truncated/short signature rejected with 403 Forbidden

--- 4. Forged Cryptographic Signature Defense ---
  ✅ PASS: Cryptographically invalid signature rejected with 403 Forbidden
  ✅ PASS: Returns INVALID_SIGNATURE error code

--- 5. Payload Validation & Structure Integrity ---
  ✅ PASS: Payload missing paymentId rejected with 400 Bad Request
  ✅ PASS: Returns MISSING_PAYMENT_ID code

--- 6. Gateway Integration Safety & Pretext Prevention ---
  ✅ PASS: Webhook cannot grant paid access when live gateway integration is inactive (501 Not Implemented)
  ✅ PASS: Returns GATEWAY_NOT_INTEGRATED code

--- 7. Manual Payment Protection from Webhook Tampering ---
  ✅ PASS: Manual payment registration created
  ✅ PASS: Manual payment starts in PENDING_VERIFICATION
  ✅ PASS: Webhook strictly barred from altering manual UPI/Bank transfer payment (403 Forbidden)
  ✅ PASS: Returns CANNOT_OVERRIDE_MANUAL_PAYMENT error
  ✅ PASS: Manual payment remains securely PENDING_VERIFICATION
  ✅ PASS: No download token granted via unauthorized webhook attempt

--- 8. Amount Tampering Rejection & Idempotency Protection ---
  ✅ PASS: Amount tampering rejected with 400 Bad Request
  ✅ PASS: Returns AMOUNT_MISMATCH error code
  ✅ PASS: Legitimate online payment webhook processed with 200 OK
  ✅ PASS: Payment status updated to COMPLETED
  ✅ PASS: Replayed webhook accepted idempotently (200 OK)
  ✅ PASS: Returns IDEMPOTENT_DELIVERY code without duplication

--- 9. Unverified Payment Entitlement Lock ---
  ✅ PASS: Paid PDF access denied without verified payment token (402 Payment Required)
  ✅ PASS: Forged download token rejected (402 Payment Required)

=================================================================
TOTAL PHASE 5 TESTS: 28
PASSED:              28
FAILED:              0
=================================================================
```

### 4.2 Regression Test Execution

| Suite Name | Command | Results |
| :--- | :--- | :--- |
| **TypeScript Typecheck** | `npm --prefix backend run typecheck` | ✅ **0 Errors (Clean)** |
| **Security Hardening Suite** | `npx tsx tests/test-security-hardening-suite.ts` | ✅ **8 / 8 Passed** |
| **Payment System & Registration Suite** | `npx tsx tests/test-academy-registration-payment.ts` | ✅ **59 / 59 Passed** |
| **Phase 5 Webhook Suite** | `npx tsx tests/test-phase5-webhook-security.ts` | ✅ **28 / 28 Passed** |

---

## 5. Gateway Status Confirmation & Remaining Risks

### Confirmation of Gateway Implementation
- **No live payment gateway was implemented or simulated in this phase.**
- The project does not currently possess active Razorpay merchant credentials.
- Selecting online checkout remains disabled (HTTP 400 `PAYMENT_METHOD_UNAVAILABLE`).
- Webhook approvals remain disabled (HTTP 501 `GATEWAY_NOT_INTEGRATED`).
- All active customer registrations flow through the legitimate, functional Manual UPI and Bank Transfer processes with mandatory administrator verification.

### Remaining Production Setup Requirements (When Live Gateway is Desired)
1. **Merchant Account Registration:** Register an official business merchant account with Razorpay or Stripe.
2. **Environment Secret Provisioning:** Configure `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, and a cryptographically strong (>=32 character) `PAYMENT_WEBHOOK_SECRET` in production environment variables.
3. **Webhook URL Configuration:** Register `https://api.viji-phonics-academy.com/api/payments/webhook` with event subscriptions (`payment.captured`, `payment.failed`, `payment.refunded`) in the merchant dashboard.
4. **No Deployment Performed:** No automatic deployment or changes to production infrastructure were made during this phase.
