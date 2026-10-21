import { Router, Request, Response } from 'express';
import crypto from 'crypto';
import { prisma, isDbConnected } from '../db';
import { AuditService } from '../services/audit.service';
import { paymentWebhookLimiter } from '../middleware/rateLimiter';
import { PaymentStatus } from '@prisma/client';
import { devFallbackStore } from '../utils/devFallbackStore';

export const paymentWebhookRouter = Router();

/**
 * Retrieves the cryptographically required webhook signing secret from the environment.
 * Strictly disallows empty strings, short placeholders, or obsolete insecure fallbacks.
 */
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

/**
 * Checks if a genuine live payment gateway provider (e.g. Razorpay merchant account) is configured.
 */
function isLiveGatewayProviderConfigured(): boolean {
  return Boolean(
    process.env.RAZORPAY_KEY_ID &&
    process.env.RAZORPAY_KEY_SECRET &&
    process.env.RAZORPAY_KEY_ID.trim() !== '' &&
    process.env.RAZORPAY_KEY_SECRET.trim() !== ''
  );
}

/**
 * Validates HMAC SHA-256 webhook signatures using constant-time comparison
 */
function verifyWebhookSignature(payload: Buffer | string, signature: string, secret: string): boolean {
  try {
    if (!signature || typeof signature !== 'string') {
      return false;
    }
    const cleanSig = signature.trim();

    // Standard 64-char hex format check for SHA-256 HMAC
    if (!/^[0-9a-fA-F]{64}$/.test(cleanSig)) {
      return false;
    }

    const hmac = crypto.createHmac('sha256', secret);
    if (Buffer.isBuffer(payload)) {
      hmac.update(payload);
    } else {
      hmac.update(payload, 'utf8');
    }
    const expectedSignature = hmac.digest('hex');

    const expectedBuffer = Buffer.from(expectedSignature, 'utf8');
    const signatureBuffer = Buffer.from(cleanSig.toLowerCase(), 'utf8');

    if (expectedBuffer.length !== signatureBuffer.length) {
      return false;
    }

    return crypto.timingSafeEqual(expectedBuffer, signatureBuffer);
  } catch {
    return false;
  }
}

/**
 * POST /api/payments/webhook
 * Secure payment webhook handler with HMAC-SHA256 signature verification,
 * timing-safe comparisons, fail-closed secret requirements, and tamper-proof verification.
 */
paymentWebhookRouter.post(
  '/',
  paymentWebhookLimiter,
  async (req: Request, res: Response): Promise<void> => {
    // 1. Signature Presence Check: Do not silently accept unsigned requests
    const signature =
      (req.headers['x-razorpay-signature'] as string) ||
      (req.headers['x-webhook-signature'] as string) ||
      (req.headers['x-signature'] as string);

    if (!signature || typeof signature !== 'string' || signature.trim() === '') {
      await AuditService.record({
        action: 'PAYMENT_WEBHOOK_MISSING_SIGNATURE',
        entityType: 'PAYMENT',
        entityId: 'UNKNOWN',
        metadata: { ip: req.ip, userAgent: req.headers['user-agent'] },
        req,
      });

      res.status(401).json({
        success: false,
        code: 'MISSING_SIGNATURE',
        message: 'Unauthorized: Missing webhook cryptographic signature',
      });
      return;
    }

    // 2. Secret Configuration Check: Fail closed if required webhook secret is not configured
    const webhookSecret = getWebhookSecret();
    if (!webhookSecret) {
      await AuditService.record({
        action: 'PAYMENT_WEBHOOK_SECRET_UNCONFIGURED',
        entityType: 'PAYMENT',
        entityId: 'UNKNOWN',
        metadata: { ip: req.ip },
        req,
      });

      res.status(503).json({
        success: false,
        code: 'WEBHOOK_NOT_CONFIGURED',
        message: 'Payment webhook handler is inactive: No genuine provider webhook secret is configured.',
      });
      return;
    }

    // 3. Cryptographic Signature Verification (Exact bytes via req.rawBody or raw string)
    const rawPayload: Buffer | string =
      (req as any).rawBody && Buffer.isBuffer((req as any).rawBody)
        ? (req as any).rawBody
        : typeof req.body === 'string'
        ? req.body
        : JSON.stringify(req.body);

    const isValid = verifyWebhookSignature(rawPayload, signature, webhookSecret);
    if (!isValid) {
      await AuditService.record({
        action: 'PAYMENT_WEBHOOK_INVALID_SIGNATURE',
        entityType: 'PAYMENT',
        entityId: 'UNKNOWN',
        metadata: { ip: req.ip, attemptedSignaturePrefix: signature.substring(0, 8) + '...' },
        req,
      });

      res.status(403).json({
        success: false,
        code: 'INVALID_SIGNATURE',
        message: 'Forbidden: Webhook signature verification failed',
      });
      return;
    }

    // 4. Payload Structure Validation
    const event = typeof req.body === 'object' && req.body !== null ? req.body : {};
    const paymentId =
      event.paymentId ||
      event.id ||
      event.payload?.payment?.entity?.id;
    const eventType = String(
      event.event ||
      event.status ||
      ''
    ).trim();

    if (!paymentId || typeof paymentId !== 'string') {
      res.status(400).json({
        success: false,
        code: 'MISSING_PAYMENT_ID',
        message: 'Missing or invalid paymentId in webhook payload.',
      });
      return;
    }

    // 5. Database / Store Lookup & STRICT PROTECTION for Manual Payments
    // Manual UPI and Bank Transfer payments cannot be overridden via webhook under any circumstances
    let existingPayment: any = null;
    let isManualPayment = false;

    if (isDbConnected()) {
      try {
        existingPayment = await prisma.payment.findFirst({
          where: {
            OR: [
              { id: paymentId },
              { invoiceNumber: paymentId },
              { transactionReference: paymentId },
            ],
          },
        });
        if (existingPayment && (existingPayment.provider === 'MANUAL' || existingPayment.provider === 'BANK_TRANSFER')) {
          isManualPayment = true;
        }
      } catch {
        // Continue to fallback store check
      }
    }

    if (!existingPayment) {
      const fallbackSubmissions = devFallbackStore.getPaymentSubmissions();
      const matched = fallbackSubmissions.find(
        (sub) => sub.referenceNumber === paymentId || sub.utrNumber === paymentId
      );
      if (matched && (matched.paymentMethod === 'MANUAL_UPI' || matched.paymentMethod === 'MANUAL_BANK')) {
        isManualPayment = true;
      }
    }

    if (isManualPayment) {
      await AuditService.record({
        action: 'PAYMENT_WEBHOOK_MANUAL_PAYMENT_OVERRIDE_ATTEMPT',
        entityType: 'PAYMENT',
        entityId: existingPayment ? existingPayment.id : paymentId,
        metadata: { paymentId, provider: existingPayment?.provider || 'MANUAL' },
        req,
      });

      res.status(403).json({
        success: false,
        code: 'CANNOT_OVERRIDE_MANUAL_PAYMENT',
        message: 'Manual UPI and Bank transfer payments must be verified by an administrator and cannot be modified via webhook.',
      });
      return;
    }

    // 6. Genuine Gateway Integration Check:
    // The academy currently does not have an active live payment gateway integration.
    // Automated webhook approvals are disabled to prevent fake or simulated completions.
    if (!isLiveGatewayProviderConfigured()) {
      await AuditService.record({
        action: 'PAYMENT_WEBHOOK_PROVIDER_NOT_INTEGRATED',
        entityType: 'PAYMENT',
        entityId: paymentId,
        metadata: { eventType, paymentId },
        req,
      });

      res.status(501).json({
        success: false,
        code: 'GATEWAY_NOT_INTEGRATED',
        message:
          'Payment gateway provider integration is not active. Automated webhook approvals are disabled until a verified merchant provider account is configured.',
      });
      return;
    }

    // 7. Hardened Payment Verification (for future live gateway activations)
    try {
      if (!isDbConnected()) {
        res.status(503).json({
          success: false,
          code: 'DATABASE_UNAVAILABLE',
          message: 'Database is currently unavailable to verify webhook payment state.',
        });
        return;
      }

      if (!existingPayment) {
        existingPayment = await prisma.payment.findFirst({
          where: {
            OR: [
              { id: paymentId },
              { invoiceNumber: paymentId },
              { transactionReference: paymentId },
            ],
          },
        });
      }

      if (!existingPayment) {
        res.status(404).json({
          success: false,
          code: 'PAYMENT_NOT_FOUND',
          message: 'Payment record not found for webhook identifier.',
        });
        return;
      }

      // Idempotency check: Repeated webhook deliveries must not duplicate enrollments or records
      if (existingPayment.status === PaymentStatus.COMPLETED) {
        res.status(200).json({
          success: true,
          code: 'IDEMPOTENT_DELIVERY',
          message: 'Payment has already been confirmed and processed.',
          data: { paymentId: existingPayment.id, status: existingPayment.status },
        });
        return;
      }

      // Amount Integrity Check
      const clientAmount = Number(event.amount || event.payload?.payment?.entity?.amount);
      if (!isNaN(clientAmount) && clientAmount > 0) {
        // If amount is passed in minor units (paise) matching 100x
        const normalizedAmount =
          clientAmount > 1000 && clientAmount === Number(existingPayment.amount) * 100
            ? clientAmount / 100
            : clientAmount;

        if (normalizedAmount !== Number(existingPayment.amount)) {
          await AuditService.record({
            action: 'PAYMENT_WEBHOOK_AMOUNT_MISMATCH',
            entityType: 'PAYMENT',
            entityId: existingPayment.id,
            metadata: { expected: Number(existingPayment.amount), received: normalizedAmount },
            req,
          });

          res.status(400).json({
            success: false,
            code: 'AMOUNT_MISMATCH',
            message: 'Integrity check failed: Webhook transaction amount does not match registered order fee.',
          });
          return;
        }
      }

      // Map event status
      const isSuccess = ['payment.captured', 'captured', 'COMPLETED', 'paid', 'order.paid'].includes(eventType);
      const isFailed = ['payment.failed', 'failed', 'FAILED'].includes(eventType);
      const isRefunded = ['payment.refunded', 'refunded', 'REFUNDED'].includes(eventType);

      if (!isSuccess && !isFailed && !isRefunded) {
        res.status(400).json({
          success: false,
          code: 'UNHANDLED_EVENT_TYPE',
          message: `Webhook event '${eventType}' does not alter payment status.`,
        });
        return;
      }

      const targetStatus: PaymentStatus = isSuccess
        ? PaymentStatus.COMPLETED
        : isRefunded
        ? PaymentStatus.REFUNDED
        : PaymentStatus.FAILED;

      const updated = await prisma.payment.update({
        where: { id: existingPayment.id },
        data: {
          status: targetStatus,
          paymentDate: targetStatus === PaymentStatus.COMPLETED ? new Date() : existingPayment.paymentDate,
        },
      });

      // Audit the validated webhook event
      await AuditService.record({
        action: `PAYMENT_WEBHOOK_${targetStatus}`,
        entityType: 'PAYMENT',
        entityId: updated.id,
        metadata: {
          invoiceNumber: updated.invoiceNumber,
          amount: Number(updated.amount),
          status: updated.status,
          provider: updated.provider,
        },
        req,
      });

      res.status(200).json({
        success: true,
        message: 'Webhook processed successfully.',
        data: { paymentId: updated.id, status: updated.status },
      });
    } catch (err: any) {
      console.error('Error processing payment webhook:', err);
      res.status(500).json({ success: false, message: 'Internal error processing webhook event.' });
    }
  }
);
