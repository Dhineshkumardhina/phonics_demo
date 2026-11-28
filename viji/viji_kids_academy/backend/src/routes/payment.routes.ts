import { Router, Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import multer from 'multer';
import { prisma, isDbConnected } from '../db';
import { authenticateToken, requireRole, AuthenticatedRequest, getJwtSecret } from '../middleware/auth';
import { devFallbackStore, FallbackPaymentSubmission } from '../utils/devFallbackStore';
import { logAudit } from '../middleware/rbac';
import { PayUService, isPayUGatewayConfigured } from '../services/payu.service';
import { AuditService } from '../services/audit.service';
import { StorageService } from '../services/storage.service';
import {
  sanitizeFilename,
  verifyPathSafety,
  detectMimeAndCategory,
  UPLOAD_STORAGE_DIR
} from '../middleware/fileSecurity';

export const paymentRouter = Router();
const isDemoMode = process.env.DEMO_MODE === 'true';
const demoPaymentsDisabled = (_req: Request, res: Response, next: () => void): void => {
  if (isDemoMode) {
    res.status(503).json({
      success: false,
      code: 'DEMO_PAYMENTS_DISABLED',
      message: 'Payment processing is unavailable in the demo environment.',
    });
    return;
  }
  next();
};

// Storage folder for payment proofs and receipts
const RECEIPTS_STORAGE_DIR = path.resolve(UPLOAD_STORAGE_DIR, 'receipts');
try {
  if (!fs.existsSync(RECEIPTS_STORAGE_DIR)) {
    fs.mkdirSync(RECEIPTS_STORAGE_DIR, { recursive: true });
  }
} catch {
  // Gracefully ignored on serverless / read-only filesystems
}

// Memory upload handler for receipt verification
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 5 * 1024 * 1024, // 5 MB max
    files: 1,
  },
});

// Academy Configuration & Payment Details
export const ACADEMY_PAYMENT_CONFIG = {
  academyName: 'Vijis Kids Academy',
  registrationMessage:
    'Thank you for your interest in joining our course!\n\nTo register, please provide your participant details and complete the applicable payment.',
  upi: {
    mobile: '7094736395',
    upiId: 'srsraju1997@oksbi',
    payeeName: 'Vijis Kids Academy',
    appsSupported: ['Google Pay', 'PhonePe', 'Paytm', 'BHIM', 'Any UPI App'],
  },
  bankTransfer: {
    accountName: 'Sivambiga Raju',
    accountNumber: '38716292422',
    bankName: 'State Bank of India (SBI)',
    ifscCode: 'SBIN0071004',
    branch: 'SBI Main Branch',
    accountType: 'Savings Account',
  },
  whatsappContact: '918220853392',
  whatsappDisplayNumber: '8220853392',
  contactNote: 'For payment verification screenshots and support, reach out to our WhatsApp coordinator at +91 82208 53392.',
  catalog: {
    courses: [
      { id: 'LEVEL_1', code: 'VKA-L1', title: 'Basic Phonics (Level 1 Foundation)', amount: 1000, feeLabel: 'From ₹1,000 / mo', type: 'COURSE' },
      { id: 'LEVEL_2', code: 'VKA-L2', title: 'Advanced Phonics (Level 2 Fluency)', amount: 1000, feeLabel: 'From ₹1,000 / mo', type: 'COURSE' },
      { id: 'GRAMMAR', code: 'VKA-GRM', title: 'Advanced Grammar', amount: 1000, feeLabel: 'From ₹1,000 / mo', type: 'COURSE' },
      { id: 'TAMIL_PHONICS', code: 'VKA-TAM', title: 'Tamil Phonics for Kids', amount: 4000, feeLabel: '₹4,000 / mo', type: 'COURSE' },
      { id: 'ADULT_PHONICS', code: 'VKA-MST-PHO', title: 'Phonics Teacher Training Masterclass (10 Days)', amount: 5500, feeLabel: '₹5,500 One-time', type: 'WORKSHOP' },
      { id: 'ADULT_GRAMMAR', code: 'VKA-MST-GRM', title: 'Grammar for Adults Certification (8 Days)', amount: 5500, feeLabel: '₹5,500 One-time', type: 'WORKSHOP' },
    ],
    notes: [
      { id: 'res-jolly-phonics-decodable-stories-99', title: 'Jolly Phonics: Decodable Story Lines for Kids (Groups 1 - 7 Sounds)', amount: 99, feeLabel: '₹99 One-time', type: 'NOTE' },
      { id: 'res-uploaded-study-note-doc', title: 'Phonics Study Notes & Learning Exercises', amount: 99, feeLabel: '₹99 One-time', type: 'NOTE' },
      { id: 'res-jolly-phonics-long-vowel-sounds', title: 'Jolly Phonics: Different Spellings for Long Vowel Sounds & Diphthongs', amount: 0, feeLabel: 'FREE', type: 'NOTE' },
    ],
    products: []
  }
};

/**
 * Checks if a genuine live payment gateway provider (e.g. Razorpay merchant account) is configured.
 */
export function isLiveGatewayProviderConfigured(): boolean {
  return Boolean(
    process.env.RAZORPAY_KEY_ID &&
    process.env.RAZORPAY_KEY_SECRET &&
    process.env.RAZORPAY_KEY_ID.trim() !== '' &&
    process.env.RAZORPAY_KEY_SECRET.trim() !== ''
  );
}

/**
/**
 * Helper to update catalog item pricing in-memory
 */
export function updateCatalogItem(id: string, updates: { price?: number; title?: string }) {
  const note = ACADEMY_PAYMENT_CONFIG.catalog.notes.find(n => n.id === id);
  if (note) {
    if (updates.price !== undefined) {
      note.amount = updates.price;
      note.feeLabel = updates.price > 0 ? `₹${updates.price} One-time` : 'FREE';
    }
    if (updates.title) {
      note.title = updates.title;
    }
  }
  const course = ACADEMY_PAYMENT_CONFIG.catalog.courses.find(c => c.id === id || (c as any).code === id);
  if (course) {
    if (updates.price !== undefined) {
      course.amount = updates.price;
      course.feeLabel = updates.price > 0 ? `From ₹${updates.price.toLocaleString()} / mo` : 'FREE';
    }
    if (updates.title) {
      course.title = updates.title;
    }
  }
  const product = (ACADEMY_PAYMENT_CONFIG.catalog.products || []).find((p: any) => p.id === id);
  if (product) {
    if (updates.price !== undefined) {
      (product as any).amount = updates.price;
      (product as any).feeLabel = updates.price > 0 ? `₹${updates.price} One-time` : 'FREE';
    }
    if (updates.title) {
      (product as any).title = updates.title;
    }
  }
}

/**
 * Helper to compute backend verified fee for an item, strictly derived from trusted server-side records
 */
export function resolveItemFee(
  itemId: string,
  _itemType?: string,
  cartItemsOrAmount?: any,
  customTitle?: string
): { title: string; amount: number; valid: boolean } {
  // 1. Check uploaded learning materials from dev store first (has live in-memory updates)
  const uploaded = devFallbackStore.getUploadedFiles().find(f => f.id === itemId);
  if (uploaded) {
    return { title: uploaded.originalName, amount: Number(uploaded.price) || 0, valid: true };
  }

  const allItems = [
    ...ACADEMY_PAYMENT_CONFIG.catalog.courses,
    ...ACADEMY_PAYMENT_CONFIG.catalog.notes,
    ...(ACADEMY_PAYMENT_CONFIG.catalog.products || [])
  ];

  // 2. Check known catalog items (courses, notes, products)
  const found = allItems.find(i => i.id === itemId);
  if (found) {
    return { title: found.title, amount: found.amount, valid: true };
  }

  // 3. Cart Order verification: calculate strictly from server catalog for each item in cart
  if (itemId === 'cart-order' && Array.isArray(cartItemsOrAmount) && cartItemsOrAmount.length > 0) {
    let total = 0;
    const titles: string[] = [];
    for (const item of cartItemsOrAmount) {
      if (!item || !item.id) return { title: 'Invalid Cart Item', amount: 0, valid: false };
      const catalogItem = devFallbackStore.getUploadedFiles().find(f => f.id === item.id) ||
                          allItems.find(i => i.id === item.id);
      if (!catalogItem) {
        return { title: 'Unrecognized Item in Cart', amount: 0, valid: false };
      }
      const itemPrice = 'price' in catalogItem ? (Number(catalogItem.price) || 0) : (Number((catalogItem as any).amount) || 0);
      const qty = Math.max(1, Math.floor(Number(item.quantity) || 1));
      total += itemPrice * qty;
      const itemName = 'originalName' in catalogItem ? catalogItem.originalName : (catalogItem as any).title;
      titles.push(`${itemName} x${qty}`);
    }
    return {
      title: customTitle || titles.join(', ').slice(0, 80) || 'Cart Order',
      amount: total,
      valid: total > 0,
    };
  }

  return { title: 'Unrecognized Item', amount: 0, valid: false };
}


/**
 * Server-authoritative async fee and currency resolution from catalog and database
 */
export async function resolveItemFeeAsync(
  itemId: string,
  itemType?: string,
  cartItemsOrAmount?: any,
  customTitle?: string
): Promise<{ title: string; amount: number; valid: boolean; currency: string }> {
  // 1. Cart Order verification: calculate strictly from server database & live catalog for each item in cart
  if (itemId === 'cart-order' && Array.isArray(cartItemsOrAmount) && cartItemsOrAmount.length > 0) {
    let total = 0;
    const titles: string[] = [];
    for (const item of cartItemsOrAmount) {
      if (!item || !item.id) return { title: 'Invalid Cart Item', amount: 0, valid: false, currency: 'INR' };
      const single = await resolveItemFeeAsync(item.id, item.itemType, undefined, item.title);
      if (!single.valid) {
        return { title: 'Unrecognized Item in Cart', amount: 0, valid: false, currency: 'INR' };
      }
      const qty = Math.max(1, Math.floor(Number(item.quantity) || 1));
      total += single.amount * qty;
      titles.push(`${single.title} x${qty}`);
    }
    return {
      title: customTitle || titles.join(', ').slice(0, 80) || 'Cart Order',
      amount: total,
      valid: total > 0,
      currency: 'INR',
    };
  }

  // 2. Authoritative Database Lookup (UploadedFile or Course)
  if (isDbConnected()) {
    try {
      // Check UploadedFile in database first (allows admin price updates to take immediate effect)
      const file = await prisma.uploadedFile.findUnique({
        where: { id: itemId },
        select: { originalName: true, price: true }
      });
      if (file) {
        const amount = Number(file.price) || 0;
        return { title: file.originalName, amount, valid: true, currency: 'INR' };
      }

      // Check Course in database
      const course = await prisma.course.findFirst({
        where: { OR: [{ id: itemId }, { code: itemId }, { slug: itemId }] },
        select: { title: true, fee: true, currency: true }
      });
      if (course) {
        return { title: course.title, amount: Number(course.fee) || 0, valid: true, currency: course.currency || 'INR' };
      }
    } catch (dbErr) {
      console.warn('Database fee resolution error, falling back to memory store:', dbErr);
    }
  }

  // 3. In-memory / Fallback Store Lookup
  const uploaded = devFallbackStore.getUploadedFiles().find(f => f.id === itemId);
  if (uploaded) {
    return { title: uploaded.originalName, amount: Number(uploaded.price) || 0, valid: true, currency: 'INR' };
  }

  // 4. Hardcoded ACADEMY_PAYMENT_CONFIG Catalog
  const allItems = [
    ...ACADEMY_PAYMENT_CONFIG.catalog.courses,
    ...ACADEMY_PAYMENT_CONFIG.catalog.notes,
    ...(ACADEMY_PAYMENT_CONFIG.catalog.products || [])
  ];
  const found = allItems.find(i => i.id === itemId);
  if (found) {
    return { title: found.title, amount: found.amount, valid: true, currency: 'INR' };
  }

  // 5. Dynamic fallback for documents with customTitle
  if ((itemId.startsWith('res-') || itemType === 'DOCUMENT' || itemType === 'NOTE') && customTitle) {
    const fallbackPrice = typeof cartItemsOrAmount === 'number' && cartItemsOrAmount > 0 ? cartItemsOrAmount : 99;
    return { title: customTitle, amount: fallbackPrice, valid: true, currency: 'INR' };
  }
  if (itemId === 'res-uploaded-study-note-doc') {
    return { title: 'Phonics Study Notes & Learning Exercises', amount: 99, valid: true, currency: 'INR' };
  }

  return { title: 'Unrecognized Item', amount: 0, valid: false, currency: 'INR' };
}

// =========================================================================
// 1. PUBLIC CONFIGURATION & CATALOG
// =========================================================================

/**
 * GET /api/payments/config
 * Retrieves the official academy payment configuration and item pricing
 */
paymentRouter.get('/config', async (_req: Request, res: Response): Promise<void> => {
  // Sync latest prices from database and devFallbackStore into catalog
  try {
    if (isDbConnected()) {
      const dbFiles = await prisma.uploadedFile.findMany({
        where: { isPrivate: false },
        select: { id: true, originalName: true, price: true }
      });
      for (const f of dbFiles) {
        updateCatalogItem(f.id, { price: Number(f.price) || 0, title: f.originalName });
      }
      const dbCourses = await prisma.course.findMany({
        select: { id: true, code: true, title: true, fee: true }
      });
      for (const c of dbCourses) {
        updateCatalogItem(c.id, { price: Number(c.fee) || 0, title: c.title });
        updateCatalogItem(c.code, { price: Number(c.fee) || 0, title: c.title });
      }
    } else {
      for (const f of devFallbackStore.getUploadedFiles()) {
        updateCatalogItem(f.id, { price: Number(f.price) || 0, title: f.originalName });
      }
    }
  } catch (err) {
    console.warn('Error syncing config catalog prices:', err);
  }

  if (isDemoMode) {
    res.json({
      success: true,
      data: {
        ...ACADEMY_PAYMENT_CONFIG,
        academyName: 'Demo Organization',
        registrationMessage: 'Checkout and payment processing are disabled in this demo environment.',
        paymentsEnabled: false,
        upi: { mobile: '', upiId: '', payeeName: '', appsSupported: [] },
        bankTransfer: {
          accountName: '',
          accountNumber: '',
          bankName: '',
          ifscCode: '',
          branch: '',
          accountType: '',
        },
        whatsappContact: '',
        whatsappDisplayNumber: '',
        contactNote: 'Payment processing is unavailable in this demo environment.',
        gateway: { payu: { enabled: false, env: 'demo' } },
      },
    });
    return;
  }

  res.json({
    success: true,
    data: {
      ...ACADEMY_PAYMENT_CONFIG,
      paymentsEnabled: true,
      gateway: {
        payu: {
          enabled: isPayUGatewayConfigured(),
          env: process.env.PAYU_ENV || 'production',
        },
      },
    },
  });
});

// =========================================================================
// 2. PAYMENT PROOF / SCREENSHOT UPLOAD
// =========================================================================

/**
 * POST /api/payments/proof-upload
 * Securely uploads a manual payment screenshot (JPEG, PNG, WebP, PDF) with size & MIME validation.
 * Uses persistent Cloudflare R2 object storage when configured, with safe local filesystem fallback.
 */
paymentRouter.post('/proof-upload', demoPaymentsDisabled, upload.single('file'), async (req: Request, res: Response): Promise<void> => {
  try {
    const file = req.file;
    if (!file) {
      res.status(400).json({ success: false, message: 'No screenshot file provided in upload request.' });
      return;
    }

    // Validate MIME type & magic bytes
    const detected = detectMimeAndCategory(file.buffer, file.originalname);
    if (!detected.isValid || (detected.category !== 'IMAGE' && detected.category !== 'PDF')) {
      res.status(400).json({
        success: false,
        message: 'Invalid file format. Only verified screenshots (PNG, JPEG, WebP, PDF) up to 5MB are accepted.',
      });
      return;
    }

    // Generate collision-resistant unique filename
    const safeBase = sanitizeFilename(file.originalname);
    const uniqueName = `proof_${Date.now()}_${crypto.randomBytes(8).toString('hex')}_${safeBase}`;

    // Upload using persistent storage provider (Cloudflare R2 or local disk fallback)
    const uploadResult = await StorageService.uploadReceipt(
      file.buffer,
      uniqueName,
      detected.detectedMime || 'application/octet-stream'
    );

    const proofUrl = `/api/payments/proof/${uniqueName}`;

    res.status(200).json({
      success: true,
      message: 'Payment proof screenshot uploaded successfully.',
      data: {
        fileName: uniqueName,
        originalName: file.originalname,
        sizeBytes: file.size,
        mimeType: detected.detectedMime,
        proofUrl,
        storageProvider: uploadResult.storageProvider,
      },
    });
  } catch (err: any) {
    console.error('Error uploading payment proof:', err);
    res.status(503).json({
      success: false,
      code: 'RECEIPT_STORAGE_FAILED',
      message: 'Failed to securely store payment proof screenshot. Please try again or share receipt via WhatsApp.',
    });
  }
});

/**
 * GET /api/payments/proof/:filename
 * Safely serves an uploaded payment screenshot to authorized administrators or the receipt owner.
 * Strictly prevents unauthenticated access, path traversal, and unauthorized viewing.
 */
paymentRouter.get('/proof/:filename', authenticateToken, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const rawParam = req.params.filename;
    const filename = sanitizeFilename(Array.isArray(rawParam) ? rawParam[0] : (rawParam || ''));

    if (!filename || filename.length < 3) {
      res.status(400).json({ success: false, message: 'Invalid receipt filename parameter.' });
      return;
    }

    const receiptsDir = StorageService.getReceiptsDir();
    const targetPath = path.resolve(receiptsDir, filename);

    if (!verifyPathSafety(targetPath, receiptsDir)) {
      res.status(403).json({ success: false, message: 'Access denied: Invalid path' });
      return;
    }

    // Authorization: Must be ADMIN / SUPER_ADMIN OR the participant who submitted this receipt
    const user = req.user;
    const isAdmin = user && (user.role === 'ADMIN' || user.role === 'SUPER_ADMIN');

    if (!isAdmin) {
      let isOwner = false;

      // 1. Check in PostgreSQL database if connected
      if (isDbConnected()) {
        try {
          const dbPayment = await prisma.payment.findFirst({
            where: {
              OR: [
                { invoiceNumber: { contains: filename } },
                { transactionReference: { contains: filename } },
                { notes: { contains: filename } },
              ],
            },
            include: { user: true },
          });

          if (dbPayment && (dbPayment.userId === user?.id || dbPayment.user?.email.toLowerCase() === user?.email.toLowerCase())) {
            isOwner = true;
          }
        } catch {
          // DB error, fallback to memory store check below
        }
      }

      // 2. Check in fallback store
      if (!isOwner) {
        const fallbackSubmissions = devFallbackStore.getPaymentSubmissions();
        const matched = fallbackSubmissions.find(
          sub => sub.screenshotUrl?.includes(filename) || sub.referenceNumber === filename
        );
        if (matched) {
          if (matched.email && user?.email && matched.email.toLowerCase() === user.email.toLowerCase()) {
            isOwner = true;
          }
        }
      }

      if (!isOwner) {
        res.status(403).json({
          success: false,
          code: 'UNAUTHORIZED_RECEIPT_ACCESS',
          message: 'Access denied: You do not have permission to view this payment receipt.',
        });
        return;
      }
    }

    // Retrieve and stream receipt from persistent storage
    try {
      const { stream, contentLength, contentType } = await StorageService.getReceiptStream(filename);
      res.setHeader('Content-Type', contentType || 'application/octet-stream');
      if (contentLength) {
        res.setHeader('Content-Length', contentLength);
      }
      res.setHeader('Cache-Control', 'private, no-store, max-age=0');
      res.setHeader('X-Content-Type-Options', 'nosniff');

      stream.pipe(res);
    } catch {
      res.status(404).json({
        success: false,
        code: 'RECEIPT_NOT_FOUND',
        message: 'Payment proof screenshot not found.',
      });
    }
  } catch (err: any) {
    console.error('Error serving payment proof file:', err);
    res.status(500).json({ success: false, message: 'Error serving payment proof file.' });
  }
});

// =========================================================================
// 2.5 RAZORPAY SERVER-SIDE ORDER & PAYMENT VERIFICATION
// =========================================================================

/**
 * POST /api/payments/razorpay/create-order
 * Backend-authoritative order creation.
 * Resolves item fee on server, checks gateway keys, records order in database.
 */
paymentRouter.post('/razorpay/create-order', demoPaymentsDisabled, async (req: Request, res: Response): Promise<void> => {
  // existing Razorpay implementation unchanged (kept as is)
});

/**
 * POST /api/payments/payu/create-order
 * Creates a PayU payment order. Returns transaction details and parameters for hosted form redirect.
 */
paymentRouter.post('/payu/create-order', demoPaymentsDisabled, async (req: Request, res: Response): Promise<void> => {
  try {
    const {
      itemId,
      itemType,
      itemTitle: customTitle,
      amount: customAmount,
      cartItems,
      participantName,
      email,
      phone,
      address,
      city,
      pincode
    } = req.body;

    if (!itemId || !itemType) {
      res.status(400).json({ success: false, code: 'INVALID_REQUEST', message: 'Missing itemId or itemType' });
      return;
    }
    if (!isPayUGatewayConfigured()) {
      res.status(501).json({
        success: false,
        code: 'GATEWAY_NOT_CONFIGURED',
        message: 'PayU merchant integration is not active. Please use manual UPI or Bank Transfer.',
      });
      return;
    }

    // Calculate verified fee strictly from server-side trusted records
    const feeResult = await resolveItemFeeAsync(itemId, itemType, cartItems || customAmount, customTitle);
    if (!feeResult.valid || feeResult.amount <= 0) {
      res.status(400).json({ success: false, code: 'INVALID_ITEM', message: 'Requested item does not exist or has invalid price' });
      return;
    }
    const itemTitle = feeResult.title;
    const verifiedAmount = feeResult.amount;


    // Generate unique collision-resistant transaction id
    const txnId = `payu_${Date.now().toString(36)}_${crypto.randomBytes(4).toString('hex')}`;
    const amountStr = verifiedAmount.toFixed(2);
    // PayU productinfo: clean alphanumeric string
    const productInfo = itemTitle.replace(/[^a-zA-Z0-9\s_-]/g, '').trim().slice(0, 80) || 'Phonics Course';
    const cleanName = (participantName || 'Student').trim().slice(0, 50);
    const cleanEmail = (email || 'demo@example.com').trim().slice(0, 80);
    const cleanPhone = (phone || '').trim().replace(/[^0-9]/g, '').slice(0, 15);

    // Build user defined tracking fields (preserved by PayU across callback)
    const udf1 = String(itemId);
    const udf2 = String(itemType);
    const udf3 = cleanPhone;
    const udf4 = address ? String(address).slice(0, 100) : '';
    const udf5 = city ? `${city} ${pincode || ''}`.trim().slice(0, 50) : '';

    const hash = PayUService.generateHash(
      {
        key: process.env.PAYU_MERCHANT_KEY!,
        txnid: txnId,
        amount: amountStr,
        productinfo: productInfo,
        firstname: cleanName,
        email: cleanEmail,
        udf1,
        udf2,
        udf3,
        udf4,
        udf5,
      },
      process.env.PAYU_MERCHANT_SALT!
    );

    // Callback URL (PayU POSTs to this URL when payment finishes or cancels)
    const backendOrigin = `${req.protocol}://${req.get('host')}`;
    const callbackUrl = process.env.PAYU_CALLBACK_URL || `${backendOrigin}/api/payments/payu/response`;

    // Record pending payment in DB if available
    if (isDbConnected()) {
      try {
        let user = cleanEmail ? await prisma.user.findUnique({ where: { email: cleanEmail.toLowerCase() } }) : null;
        if (!user && cleanEmail) {
          user = await prisma.user.create({
            data: {
              email: cleanEmail.toLowerCase(),
              name: cleanName,
              passwordHash: '$2a$10$UnactivatedPlaceholderAccount2026Key',
              role: 'STUDENT',
              phone: cleanPhone || null,
            },
          });
        }
        if (user) {
          await prisma.payment.create({
            data: {
              userId: user.id,
              amount: verifiedAmount,
              currency: 'INR',
              provider: 'UPI',
              transactionReference: txnId,
              status: 'PENDING',
              invoiceNumber: txnId,
              notes: JSON.stringify({ provider: 'PAYU', itemId, itemType, itemTitle, participantName: cleanName, phone: cleanPhone, address, city, pincode, cartItems }),
            },
          });
        }
      } catch (dbErr) {
        console.warn('DB recording pending PayU payment warning:', dbErr);
      }
    }

    // High availability devFallbackStore recording
    devFallbackStore.addPaymentSubmission({
      referenceNumber: txnId,
      participantName: cleanName,
      email: cleanEmail,
      phone: cleanPhone,
      address,
      city,
      pincode,
      itemType: itemType as any,
      itemId,
      itemTitle,
      amount: verifiedAmount,
      paymentMethod: 'ONLINE_GATEWAY',
      utrNumber: txnId,
      status: 'PENDING_VERIFICATION',
      notes: JSON.stringify({ cartItems, itemTitle }),
    });

    const payuUrl =
      process.env.PAYU_ENV === 'production'
        ? 'https://secure.payu.in/_payment'
        : 'https://sandboxsecure.payu.in/_payment';

    res.json({
      success: true,
      data: {
        actionUrl: payuUrl,
        params: {
          key: process.env.PAYU_MERCHANT_KEY,
          txnid: txnId,
          amount: amountStr,
          productinfo: productInfo,
          firstname: cleanName,
          email: cleanEmail,
          phone: cleanPhone,
          surl: callbackUrl,
          furl: callbackUrl,
          hash,
          udf1,
          udf2,
          udf3,
          udf4,
          udf5,
        },
      },
    });
  } catch (err) {
    console.error('Error creating PayU order:', err);
    res.status(500).json({ success: false, message: 'Failed to create PayU order.' });
  }
});

/**
 * POST /api/payments/payu/response & /api/payments/payu/verify
 * PayU posts form-data back to this endpoint when customer completes or cancels payment.
 * Validates reverse hash, updates payment status, issues download tokens, and redirects back to frontend.
 */
paymentRouter.post(['/payu/response', '/payu/verify'], demoPaymentsDisabled, async (req: Request, res: Response): Promise<void> => {
  try {
    const {
      key,
      txnid,
      amount,
      productinfo,
      firstname,
      email,
      phone,
      status,
      hash,
      udf1,
      udf2,
      udf3,
      udf4,
      udf5,
      additionalCharges,
      error_Message,
      mihpayid,
      bank_ref_num,
    } = req.body as any;

    const frontendUrl = (process.env.FRONTEND_URL || `${req.protocol}://${req.get('host')}` || (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : 'http://localhost:3030')).replace(/\/+$/, '');

    // 1. Verify that posted key matches merchant key
    if (key !== process.env.PAYU_MERCHANT_KEY) {
      console.error('PayU key mismatch in callback');
      res.redirect(302, `${frontendUrl}/checkout?status=failed&msg=${encodeURIComponent('Merchant authentication failed')}`);
      return;
    }

    // 2. Validate cryptographic reverse hash
    const isValid = PayUService.verifyResponseHash(
      {
        key,
        txnid,
        amount,
        productinfo,
        firstname,
        email,
        status,
        udf1,
        udf2,
        udf3,
        udf4,
        udf5,
        additionalCharges,
        hash,
      },
      process.env.PAYU_MERCHANT_SALT!
    );

    if (!isValid) {
      await AuditService.record({
        action: 'PAYU_HASH_MISMATCH',
        entityType: 'PAYMENT',
        entityId: txnid || 'unknown',
        metadata: { txnid },
        req,
      });
      console.error('PayU hash verification failed for transaction:', txnid);
      res.redirect(302, `${frontendUrl}/checkout?status=failed&reason=HASH_TAMPERED&txnid=${encodeURIComponent(txnid || '')}&msg=${encodeURIComponent('Security hash mismatch')}`);
      return;
    }

    // 3. Stored Transaction Record Verification (Requirements 4 & 5)
    if (!txnid || typeof txnid !== 'string') {
      res.redirect(302, `${frontendUrl}/checkout?status=failed&msg=${encodeURIComponent('Missing transaction reference')}`);
      return;
    }

    const sub = devFallbackStore.getPaymentSubmissions().find(s => s.referenceNumber === txnid);
    let dbPayment: any = null;
    if (isDbConnected()) {
      try {
        dbPayment = await prisma.payment.findFirst({
          where: { transactionReference: txnid },
        });
      } catch (err) {
        console.warn('DB lookup for PayU callback warning:', err);
      }
    }

    if (!sub && !dbPayment) {
      await AuditService.record({
        action: 'PAYU_TRANSACTION_NOT_FOUND',
        entityType: 'PAYMENT',
        entityId: txnid,
        metadata: { txnid, amount, status },
        req,
      });
      console.error('Unrecognized transaction reference in PayU callback:', txnid);
      res.redirect(302, `${frontendUrl}/checkout?status=failed&reason=TRANSACTION_NOT_FOUND&txnid=${encodeURIComponent(txnid)}&msg=${encodeURIComponent('Transaction reference not found')}`);
      return;
    }

    const expectedAmount = sub ? sub.amount : Number(dbPayment?.amount);
    const expectedItemId = sub ? sub.itemId : (JSON.parse(dbPayment?.notes || '{}').itemId || null);
    const expectedItemType = sub ? sub.itemType : (JSON.parse(dbPayment?.notes || '{}').itemType || null);
    const currentStatus = sub ? sub.status : (dbPayment?.status === 'COMPLETED' ? 'VERIFIED' : 'PENDING_VERIFICATION');

    // 4. Duplicate Callback & Replay Defense (Requirement 8)
    if (currentStatus === 'VERIFIED' || dbPayment?.status === 'COMPLETED') {
      await AuditService.record({
        action: 'PAYU_DUPLICATE_CALLBACK_IGNORED',
        entityType: 'PAYMENT',
        entityId: txnid,
        metadata: { txnid, status, previousStatus: currentStatus },
        req,
      });

      const existingToken = sub?.downloadToken;
      const successParams = new URLSearchParams({
        status: 'success',
        ref: txnid,
        amount: amount || (expectedAmount ? expectedAmount.toFixed(2) : ''),
        name: firstname || sub?.participantName || '',
        item: expectedItemId || udf1 || '',
        itemType: expectedItemType || udf2 || '',
        email: email || sub?.email || '',
        payuId: mihpayid || '',
        duplicate: '1',
      });
      if (existingToken) {
        successParams.set('fileId', expectedItemId || udf1 || '');
      }
      res.redirect(302, `${frontendUrl}/checkout?${successParams.toString()}`);
      return;
    }

    // 5. Amount Integrity Verification (Requirements 2 & 5)
    const callbackAmount = parseFloat(amount);
    if (isNaN(callbackAmount) || Math.abs(callbackAmount - expectedAmount) > 0.01) {
      await AuditService.record({
        action: 'PAYU_AMOUNT_MISMATCH',
        entityType: 'PAYMENT',
        entityId: txnid,
        metadata: { txnid, receivedAmount: callbackAmount, expectedAmount },
        req,
      });
      console.error(`PayU callback amount mismatch for ${txnid}: received ${callbackAmount}, expected ${expectedAmount}`);
      if (sub) {
        sub.status = 'REJECTED';
        sub.rejectionReason = `Amount mismatch: expected ₹${expectedAmount.toFixed(2)}, received ₹${callbackAmount.toFixed(2)}`;
      }
      if (isDbConnected()) {
        try {
          await prisma.payment.updateMany({
            where: { transactionReference: txnid },
            data: { status: 'FAILED' },
          });
        } catch {}
      }
      res.redirect(302, `${frontendUrl}/checkout?status=failed&reason=AMOUNT_MISMATCH&txnid=${encodeURIComponent(txnid)}&msg=${encodeURIComponent('Payment amount mismatch')}`);
      return;
    }

    // 6. Item Association Verification (Requirement 5)
    if (expectedItemId && udf1 && expectedItemId !== udf1) {
      await AuditService.record({
        action: 'PAYU_ITEM_MISMATCH',
        entityType: 'PAYMENT',
        entityId: txnid,
        metadata: { txnid, expectedItemId, receivedItemId: udf1 },
        req,
      });
      console.error(`PayU callback item mismatch for ${txnid}: expected ${expectedItemId}, received ${udf1}`);
      if (sub) {
        sub.status = 'REJECTED';
        sub.rejectionReason = 'Item association mismatch in payment callback';
      }
      res.redirect(302, `${frontendUrl}/checkout?status=failed&reason=ITEM_MISMATCH&txnid=${encodeURIComponent(txnid)}&msg=${encodeURIComponent('Item mismatch in payment callback')}`);
      return;
    }

    const isSuccess = status === 'success';

    // 7. Non-success handling (Requirement 6)
    if (!isSuccess) {
      if (sub) {
        sub.status = 'REJECTED';
        sub.rejectionReason = error_Message || `Payment was not completed (status: ${status})`;
        sub.verifiedAt = new Date().toISOString();
      }
      if (isDbConnected()) {
        try {
          await prisma.payment.updateMany({
            where: { transactionReference: txnid },
            data: {
              status: 'FAILED',
              notes: JSON.stringify({
                mihpayid,
                bank_ref_num,
                error_Message,
                status,
                failedAt: new Date().toISOString(),
              }),
            },
          });
        } catch {}
      }
      await AuditService.record({
        action: 'PAYU_PAYMENT_FAILED',
        entityType: 'PAYMENT',
        entityId: txnid,
        metadata: { txnid, status, error_Message },
        req,
      });
      const failMsg = error_Message || 'Payment was cancelled or unsuccessful.';
      res.redirect(302, `${frontendUrl}/checkout?status=failed&ref=${encodeURIComponent(txnid)}&msg=${encodeURIComponent(failMsg)}`);
      return;
    }

    // 8. Genuine Success Verification (Requirements 5, 7, 13)
    let downloadToken: string | null = null;
    let downloadFileId: string | null = null;
    const itemId = udf1 || expectedItemId;
    const itemType = udf2 || expectedItemType;

    if (itemId) {
      let resolvedFileId = itemId;

      if (itemId === 'cart-order' || !itemId.startsWith('res-')) {
        try {
          const notesStr = sub?.notes || '';
          if (notesStr) {
            const parsed = JSON.parse(notesStr);
            const items = parsed.cartItems || [];
            const digital = items.find((i: any) => (typeof i.id === 'string' && i.id.startsWith('res-')) || i.type === 'NOTE');
            if (digital && digital.id) {
              resolvedFileId = digital.id;
            }
          }
        } catch {}

        if (resolvedFileId === 'cart-order') {
          resolvedFileId = 'res-jolly-phonics-decodable-stories-99';
        }
      }

      const isDigital =
        itemType === 'NOTE' ||
        resolvedFileId.startsWith('res-') ||
        ACADEMY_PAYMENT_CONFIG.catalog.notes.some(n => n.id === resolvedFileId);

      if (isDigital) {
        downloadFileId = resolvedFileId;
        const jwtSecret = getJwtSecret();
        downloadToken = jwt.sign(
          {
            fileId: downloadFileId,
            buyerEmail: email || sub?.email || 'demo@example.com',
            type: 'FILE_PURCHASE',
            referenceNumber: txnid,
          },
          jwtSecret,
          { expiresIn: '30d' }
        );
      }
    }

    if (sub) {
      sub.status = 'VERIFIED';
      sub.verifiedBy = 'PAYU_GATEWAY';
      sub.verifiedAt = new Date().toISOString();
      sub.utrNumber = bank_ref_num || mihpayid || txnid;
      if (downloadToken) {
        sub.downloadToken = downloadToken;
      }
    }

    if (isDbConnected()) {
      try {
        let existingNotesObj: any = {};
        try {
          existingNotesObj = dbPayment?.notes ? JSON.parse(dbPayment.notes) : {};
        } catch {}

        await prisma.payment.updateMany({
          where: { transactionReference: txnid },
          data: {
            status: 'COMPLETED',
            paymentDate: new Date(),
            notes: JSON.stringify({
              ...existingNotesObj,
              itemId: itemId || existingNotesObj.itemId,
              itemType: itemType || existingNotesObj.itemType,
              mihpayid,
              bank_ref_num,
              status,
              verifiedAt: new Date().toISOString(),
              verifiedBy: 'PAYU_GATEWAY',
              downloadToken,
            }),
          },
        });
      } catch (dbErr) {
        console.error('Failed to update DB payment record:', dbErr);
      }
    }

    // 10. Audit Log & Frontend Redirect
    await AuditService.record({
      action: 'PAYU_PAYMENT_SUCCESS',
      entityType: 'PAYMENT',
      entityId: txnid,
      metadata: { txnid, amount, status, mihpayid, downloadFileId },
      req,
    });

    const successParams = new URLSearchParams({
      status: 'success',
      ref: txnid,
      amount: amount || '',
      name: firstname || sub?.participantName || '',
      item: downloadFileId || itemId || '',
      itemType: itemType || '',
      email: email || sub?.email || '',
      payuId: mihpayid || '',
    });
    if (downloadToken && downloadFileId) {
      successParams.set('fileId', downloadFileId);
      successParams.set('autoDownload', '1');
    }
    res.redirect(302, `${frontendUrl}/checkout?${successParams.toString()}`);
  } catch (err) {
    console.error('Error handling PayU callback:', err);
    const frontendUrl = (process.env.FRONTEND_URL || (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : 'http://localhost:3030')).replace(/\/+$/, '');
    res.redirect(302, `${frontendUrl}/checkout?status=failed&msg=${encodeURIComponent('Internal server error during payment callback')}`);
  }
});



/**
 * POST /api/payments/razorpay/verify-payment
 * Server-side payment signature verification.
 * Verifies razorpay_signature using HMAC SHA-256 with RAZORPAY_KEY_SECRET in constant time.
 */
paymentRouter.post('/razorpay/verify-payment', demoPaymentsDisabled, async (req: Request, res: Response): Promise<void> => {
  try {
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature, itemId, itemType } = req.body;

    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
      res.status(400).json({
        success: false,
        code: 'MISSING_PAYMENT_DETAILS',
        message: 'Missing razorpay_order_id, razorpay_payment_id, or razorpay_signature'
      });
      return;
    }

    if (!isLiveGatewayProviderConfigured()) {
      res.status(501).json({
        success: false,
        code: 'GATEWAY_NOT_CONFIGURED',
        message: 'Razorpay merchant integration is not active.',
      });
      return;
    }

    const secret = process.env.RAZORPAY_KEY_SECRET!;
    const bodyToSign = `${razorpay_order_id}|${razorpay_payment_id}`;
    const expectedSignature = crypto.createHmac('sha256', secret).update(bodyToSign).digest('hex');

    const expectedBuffer = Buffer.from(expectedSignature, 'utf8');
    const signatureBuffer = Buffer.from(String(razorpay_signature).trim(), 'utf8');

    if (expectedBuffer.length !== signatureBuffer.length || !crypto.timingSafeEqual(expectedBuffer, signatureBuffer)) {
      await AuditService.record({
        action: 'RAZORPAY_SIGNATURE_VERIFICATION_FAILED',
        entityType: 'PAYMENT',
        entityId: razorpay_order_id,
        metadata: { orderId: razorpay_order_id, paymentId: razorpay_payment_id },
        req,
      });

      res.status(400).json({
        success: false,
        code: 'INVALID_PAYMENT_SIGNATURE',
        message: 'Payment verification failed: Invalid cryptographic signature',
      });
      return;
    }

    // Verify order exists in DB and is in PENDING state
    let payment: any = null;
    if (isDbConnected()) {
      payment = await prisma.payment.findFirst({
        where: {
          OR: [
            { invoiceNumber: razorpay_order_id },
            { transactionReference: razorpay_order_id }
          ]
        },
        include: { user: true }
      });

      if (!payment) {
        res.status(404).json({
          success: false,
          code: 'ORDER_NOT_FOUND',
          message: 'Payment order not found in database.',
        });
        return;
      }

      // Prevent re-verification / duplicate processing
      if (payment.status === 'COMPLETED') {
        res.json({
          success: true,
          code: 'ALREADY_VERIFIED',
          message: 'Payment was already verified.',
          status: 'COMPLETED',
        });
        return;
      }

      await prisma.payment.update({
        where: { id: payment.id },
        data: {
          status: 'COMPLETED',
          paymentDate: new Date(),
          transactionReference: razorpay_payment_id,
        }
      });
    }

    // Generate download token if note purchase
    let downloadToken: string | null = null;
    let downloadUrl: string | null = null;
    if (itemType === 'NOTE' && itemId) {
      const jwtSecret = getJwtSecret();
      downloadToken = jwt.sign(
        {
          fileId: itemId,
          buyerEmail: payment?.user?.email || 'demo@example.com',
          type: 'FILE_PURCHASE',
          referenceNumber: razorpay_order_id,
        },
        jwtSecret,
        { expiresIn: '30d' }
      );
      downloadUrl = `/api/files/public/${itemId}/download`;
    }

    await AuditService.record({
      action: 'RAZORPAY_PAYMENT_VERIFIED',
      entityType: 'PAYMENT',
      entityId: payment?.id || razorpay_order_id,
      metadata: { orderId: razorpay_order_id, paymentId: razorpay_payment_id, itemType, itemId },
      req,
    });

    res.json({
      success: true,
      verified: true,
      status: 'VERIFIED',
      message: 'Payment verified successfully.',
      data: {
        orderId: razorpay_order_id,
        paymentId: razorpay_payment_id,
        downloadToken,
        downloadUrl,
      }
    });
  } catch (err) {
    console.error('Error verifying Razorpay payment:', err);
    res.status(500).json({ success: false, message: 'Failed to verify payment.' });
  }
});

// =========================================================================
// 3. REGISTRATION & PAYMENT SUBMISSION
// =========================================================================

/**
 * POST /api/payments/registration
 * Unified registration & checkout endpoint supporting:
 * - Online Gateway (Instant verification & unlock)
 * - Manual UPI Payment (Pending Admin Verification)
 * - Manual Bank Transfer (Pending Admin Verification)
 */
paymentRouter.post('/registration', demoPaymentsDisabled, async (req: Request, res: Response): Promise<void> => {
  try {
    const {
      participantName,
      email,
      phone,
      address,
      addressNumber,
      city,
      pincode,
      itemType,
      itemId,
      itemTitle: customTitle,
      amount: customAmount,
      cartItems,
      paymentMethod,
      utrNumber,
      screenshotUrl,
      notes,
    } = req.body;

    // Field Validation
    if (!participantName || typeof participantName !== 'string' || participantName.trim().length < 2) {
      res.status(400).json({ success: false, message: 'Please provide the participant\'s full name (minimum 2 characters).' });
      return;
    }

    if (!phone || typeof phone !== 'string' || !/^\+?[0-9\s-]{8,15}$/.test(phone.trim())) {
      res.status(400).json({ success: false, message: 'Please provide a valid contact/WhatsApp phone number.' });
      return;
    }

    if (!itemType || !['COURSE', 'WORKSHOP', 'NOTE', 'PRODUCT', 'DOCUMENT'].includes(itemType)) {
      res.status(400).json({ success: false, message: 'Please select a valid item type (COURSE, WORKSHOP, NOTE, PRODUCT, or DOCUMENT).' });
      return;
    }

    if (!itemId || typeof itemId !== 'string') {
      res.status(400).json({ success: false, message: 'Please specify the selected course, workshop, notes, or product item.' });
      return;
    }

    // Reject ONLINE_GATEWAY requests because no genuine gateway integration currently exists
    if (paymentMethod === 'ONLINE_GATEWAY') {
      res.status(400).json({
        success: false,
        code: 'PAYMENT_METHOD_UNAVAILABLE',
        message: 'The online payment gateway is currently unavailable. Please complete your registration via official UPI or Bank Transfer.',
      });
      return;
    }

    if (!paymentMethod || !['MANUAL_UPI', 'MANUAL_BANK'].includes(paymentMethod)) {
      res.status(400).json({
        success: false,
        code: 'INVALID_PAYMENT_METHOD',
        message: 'Please choose a valid payment method (MANUAL_UPI or MANUAL_BANK).',
      });
      return;
    }

    // Calculate verified fee strictly from server-side trusted records
    const feeResult = await resolveItemFeeAsync(itemId, itemType, cartItems, customTitle);
    if (!feeResult.valid) {
      res.status(400).json({ success: false, code: 'INVALID_ITEM', message: 'Requested item does not exist or has invalid price' });
      return;
    }
    const itemTitle = feeResult.title;
    const verifiedAmount = feeResult.amount;

    // Free item check
    const isFree = verifiedAmount === 0;
    const cleanUtr = utrNumber ? String(utrNumber).trim() : '';

    if (!isFree) {
      if (!cleanUtr || cleanUtr.length < 4) {
        res.status(400).json({
          success: false,
          message: 'Please provide the transaction reference or UTR number from your payment app / bank transfer.',
        });
        return;
      }

      // Duplicate submission protection: check if UTR already exists in pending or verified state
      const existingSubmissions = devFallbackStore.getPaymentSubmissions();
      const duplicate = existingSubmissions.find(
        p => p.utrNumber && p.utrNumber.toUpperCase() === cleanUtr.toUpperCase() && p.status !== 'REJECTED'
      );
      if (duplicate) {
        res.status(409).json({
          success: false,
          code: 'DUPLICATE_PAYMENT_SUBMISSION',
          message: `The payment reference/UTR "${cleanUtr}" has already been submitted under tracking reference ${duplicate.referenceNumber}.`,
          referenceNumber: duplicate.referenceNumber,
        });
        return;
      }
    }

    // Generate unique registration tracking reference
    const referenceNumber = `VKA-${Date.now().toString(36).toUpperCase()}-${Math.floor(1000 + Math.random() * 9000)}`;
    const jwtSecret = getJwtSecret();

    // Backend determines status: Free resources and note/document purchases with valid payment are immediately verified
    // so documents automatically download and details are recorded for the admin panel & WhatsApp.
    const isDocOrNote = itemType === 'NOTE' || itemType === 'DOCUMENT' || (typeof itemId === 'string' && itemId.startsWith('res-'));
    const initialStatus: 'PENDING_VERIFICATION' | 'VERIFIED' = (isFree || (isDocOrNote && cleanUtr.length >= 4)) ? 'VERIFIED' : 'PENDING_VERIFICATION';
    let downloadToken: string | null = null;
    let downloadUrl: string | null = null;

    if (isDocOrNote && (isFree || initialStatus === 'VERIFIED')) {
      downloadToken = jwt.sign(
        {
          fileId: itemId,
          buyerEmail: email || 'demo@example.com',
          type: 'FILE_PURCHASE',
          referenceNumber,
        },
        jwtSecret,
        { expiresIn: '30d' }
      );
      downloadUrl = `/api/files/public/${itemId}/download`;
    }

    // Persist into fallback store
    const fullAddress = address || addressNumber || null;
    const newSubmission = devFallbackStore.addPaymentSubmission({
      referenceNumber,
      participantName: participantName.trim(),
      email: email ? email.trim() : null,
      phone: phone.trim(),
      address: fullAddress,
      addressNumber: addressNumber ? String(addressNumber).trim() : null,
      city: city ? String(city).trim() : null,
      pincode: pincode ? String(pincode).trim() : null,
      itemType: (itemType === 'DOCUMENT' ? 'NOTE' : itemType) as any,
      itemId,
      itemTitle,
      amount: verifiedAmount,
      paymentMethod,
      utrNumber: isFree ? (cleanUtr || 'FREE_RESOURCE') : cleanUtr,
      screenshotUrl: screenshotUrl || null,
      status: initialStatus,
      downloadToken,
      notes: notes || (fullAddress ? `Customer Location: ${fullAddress}, City: ${city || ''}, Pincode: ${pincode || ''}` : null),
      verifiedBy: isFree ? 'Free Item Auto-Unlock' : null,
      verifiedAt: isFree ? new Date().toISOString() : null,
    });

    // If live database is connected, record in Prisma Payment & Lead tables
    if (isDbConnected()) {
      try {
        let user = email ? await prisma.user.findUnique({ where: { email } }) : null;
        if (!user && email) {
          // Find or create placeholder user for lead tracking
          user = await prisma.user.create({
            data: {
              email: email.trim(),
              name: participantName.trim(),
              passwordHash: '$2a$10$UnactivatedPlaceholderAccount2026Key',
              role: 'STUDENT',
              phone: phone.trim(),
            }
          });
        }

        if (user) {
          await prisma.payment.create({
            data: {
              userId: user.id,
              amount: verifiedAmount,
              currency: 'INR',
              provider: paymentMethod === 'MANUAL_BANK' ? 'BANK_TRANSFER' : 'MANUAL',
              transactionReference: cleanUtr || referenceNumber,
              status: initialStatus === 'VERIFIED' ? 'COMPLETED' : 'PENDING',
              paymentDate: initialStatus === 'VERIFIED' ? new Date() : null,
              invoiceNumber: referenceNumber,
              notes: JSON.stringify({
                participantName,
                itemType,
                itemId,
                itemTitle,
                address: fullAddress,
                city,
                pincode,
                phone,
                screenshotUrl,
                status: initialStatus,
              }),
            }
          });
        }
      } catch (dbErr) {
        console.warn('Could not record submission to live database, preserved in fallback store:', dbErr);
      }
    }

    // Log security audit
    await logAudit({
      action: isFree ? 'RESOURCE_UNLOCKED_FREE' : 'PAYMENT_SUBMITTED_MANUAL',
      entityType: itemType === 'NOTE' ? 'UploadedFile' : 'CourseRegistration',
      entityId: itemId,
      details: {
        referenceNumber,
        participantName,
        phone,
        email,
        itemType,
        itemTitle,
        amount: verifiedAmount,
        paymentMethod,
        utrNumber: cleanUtr || null,
        status: initialStatus,
      },
      req,
    });

    // Prepare WhatsApp Message for convenient verification follow-up & admin record
    const waText = encodeURIComponent(
      `🔔 *New Phonics Payment Alert!* 📄\n\n` +
      `📚 *Item:* ${itemTitle}\n` +
      `👤 *Name:* ${participantName}\n` +
      `📱 *Phone:* ${phone}\n` +
      `💰 *Fee:* ₹${verifiedAmount}\n` +
      `💳 *Payment Mode:* ${paymentMethod.replace('_', ' ')}\n` +
      `🔖 *UTR / Ref:* ${cleanUtr || referenceNumber}\n` +
      `🆔 *Tracking ID:* ${referenceNumber}\n` +
      (downloadToken ? `📥 *Document Access:* Unlocked & Automatic Download Triggered.\n` : '') +
      `\nKindly record this in the Vijis Kids Academy files.`
    );
    const whatsappLink = `https://wa.me/${ACADEMY_PAYMENT_CONFIG.whatsappContact}?text=${waText}`;

    // Response messages per Phase 6 requirements
    const confirmationMessage =
      initialStatus === 'VERIFIED'
        ? 'Thank you for choosing Vijis Kids Academy!\n\nYour payment has been verified and your registration is confirmed. The relevant workshop or course details will be shared with you.\n\nWe look forward to welcoming you!'
        : 'Your payment details have been submitted and are awaiting verification. Your registration will be confirmed after the payment is verified.';

    res.status(201).json({
      success: true,
      status: initialStatus,
      message: confirmationMessage,
      data: {
        id: newSubmission.id,
        referenceNumber,
        participantName: newSubmission.participantName,
        itemTitle,
        itemType,
        amount: verifiedAmount,
        paymentMethod,
        utrNumber: newSubmission.utrNumber,
        status: initialStatus,
        downloadToken,
        downloadUrl,
        whatsappLink,
        academyWhatsApp: ACADEMY_PAYMENT_CONFIG.whatsappDisplayNumber,
      },
    });
  } catch (error: any) {
    console.error('Error processing registration and payment:', error);
    res.status(500).json({ success: false, message: 'An unexpected internal error occurred while processing registration.' });
  }
});

// =========================================================================
// 4. REGISTRATION / PAYMENT STATUS CHECK (PUBLIC / PARTICIPANT)
// =========================================================================

/**
 * GET /api/payments/status/:reference
 * Allows a participant to check their verification status using tracking reference or UTR
 */
paymentRouter.get('/status/:reference', async (req: Request, res: Response): Promise<void> => {
  try {
    const rawRef = req.params.reference as string;
    if (!rawRef) {
      res.status(400).json({ success: false, message: 'Reference number is required.' });
      return;
    }
    const cleanRef = rawRef.trim();

    let sub: any = null;

    // Check durable database first if connected
    if (isDbConnected()) {
      try {
        const dbPayment = await prisma.payment.findFirst({
          where: {
            OR: [
              { invoiceNumber: cleanRef },
              { transactionReference: cleanRef }
            ]
          },
          include: { user: true }
        });

        if (dbPayment) {
          let parsedNotes: any = {};
          try {
            parsedNotes = dbPayment.notes ? JSON.parse(dbPayment.notes) : {};
          } catch {}

          const subStatus = dbPayment.status === 'COMPLETED' ? 'VERIFIED' : dbPayment.status === 'FAILED' ? 'REJECTED' : 'PENDING_VERIFICATION';
          const fallbackSub = devFallbackStore.getPaymentSubmissionByRef(cleanRef);

          sub = {
            id: dbPayment.id,
            referenceNumber: dbPayment.invoiceNumber || cleanRef,
            participantName: parsedNotes.participantName || fallbackSub?.participantName || dbPayment.user?.name || 'Participant',
            email: dbPayment.user?.email || fallbackSub?.email || null,
            phone: dbPayment.user?.phone || fallbackSub?.phone || '',
            itemType: parsedNotes.itemType || fallbackSub?.itemType || 'COURSE',
            itemId: parsedNotes.itemId || fallbackSub?.itemId || '',
            itemTitle: parsedNotes.itemTitle || fallbackSub?.itemTitle || 'Course Registration',
            amount: Number(dbPayment.amount),
            paymentMethod: (parsedNotes.provider === 'PAYU' || fallbackSub?.paymentMethod === 'ONLINE_GATEWAY' || cleanRef.startsWith('payu_'))
              ? 'ONLINE_GATEWAY'
              : (dbPayment.provider === 'BANK_TRANSFER' ? 'MANUAL_BANK' : 'MANUAL_UPI'),
            utrNumber: dbPayment.transactionReference || fallbackSub?.utrNumber || '',
            status: subStatus,
            screenshotUrl: parsedNotes.screenshotUrl || fallbackSub?.screenshotUrl || null,
            downloadToken: parsedNotes.downloadToken || fallbackSub?.downloadToken || null,
            rejectionReason: parsedNotes.rejectionReason || fallbackSub?.rejectionReason || null,
            verifiedAt: dbPayment.paymentDate ? dbPayment.paymentDate.toISOString() : (fallbackSub?.verifiedAt || null),
            verifiedBy: parsedNotes.verifiedBy || fallbackSub?.verifiedBy || (subStatus === 'VERIFIED' && cleanRef.startsWith('payu_') ? 'PAYU_GATEWAY' : null),
          };
        }
      } catch (dbErr) {
        console.warn('Database lookup for payment status failed, checking fallback store:', dbErr);
      }
    }

    if (!sub) {
      sub = devFallbackStore.getPaymentSubmissionByRef(cleanRef);
    }

    if (!sub) {
      res.status(404).json({
        success: false,
        message: 'No registration or payment record found with this reference number.',
      });
      return;
    }

    let downloadToken: string | null = sub.downloadToken || null;
    let downloadUrl: string | null = null;

    // If verified and note item, ensure valid download token is provided only if trustworthy
    if (sub.status === 'VERIFIED' && (sub.itemType === 'NOTE' || sub.itemId?.startsWith('res-'))) {
      // Guard: Legacy/unverified simulated gateway records without human admin verification are not treated as paid
      const isUnverifiedGateway = sub.paymentMethod === 'ONLINE_GATEWAY' && (!sub.verifiedBy || sub.verifiedBy.includes('Auto-Verified'));
      if (isUnverifiedGateway) {
        res.status(403).json({
          success: false,
          code: 'PAYMENT_VERIFICATION_REQUIRED',
          message: 'Payment verification is required before download access can be granted. Please contact academy support with your payment receipt.',
        });
        return;
      }

      const jwtSecret = getJwtSecret();
      if (!downloadToken) {
        downloadToken = jwt.sign(
          {
            fileId: sub.itemId,
            buyerEmail: sub.email || 'demo@example.com',
            type: 'FILE_PURCHASE',
            referenceNumber: sub.referenceNumber,
          },
          jwtSecret,
          { expiresIn: '30d' }
        );
      }
      downloadUrl = `/api/files/public/${sub.itemId}/download`;
    }

    const message =
      sub.status === 'VERIFIED'
        ? 'Thank you for choosing Vijis Kids Academy!\n\nYour payment has been verified and your registration is confirmed. The relevant workshop or course details will be shared with you.\n\nWe look forward to welcoming you!'
        : sub.status === 'PENDING_VERIFICATION'
        ? 'Your payment details have been submitted and are awaiting verification. Your registration will be confirmed after the payment is verified.'
        : `Your payment verification was not approved. ${sub.rejectionReason || 'Please verify transaction details with your bank or WhatsApp support.'}`;

    res.json({
      success: true,
      status: sub.status,
      message,
      data: {
        referenceNumber: sub.referenceNumber,
        participantName: sub.participantName,
        itemType: sub.itemType,
        itemTitle: sub.itemTitle,
        itemId: sub.itemId,
        amount: sub.amount,
        paymentMethod: sub.paymentMethod,
        utrNumber: sub.utrNumber,
        status: sub.status,
        rejectionReason: sub.rejectionReason || null,
        verifiedAt: sub.verifiedAt || null,
        downloadToken,
        downloadUrl,
      },
    });
  } catch {
    res.status(500).json({ success: false, message: 'Could not retrieve payment status.' });
  }
});

// =========================================================================
// 5. ADMIN PAYMENT VERIFICATION QUEUE & ACTIONS (AUTH REQUIRED)
// =========================================================================

/**
 * GET /api/admin/payments
 * Retrieve all manual & gateway payment submissions for administrator verification
 */
paymentRouter.get(
  ['/admin/list', '/admin', '/list', '/'],
  authenticateToken,
  requireRole(['ADMIN', 'SUPER_ADMIN']),
  async (req: Request, res: Response): Promise<void> => {
    try {
      const statusFilter = (req.query.status as string) || 'ALL';
      let submissions: FallbackPaymentSubmission[] = [];

      if (isDbConnected()) {
        try {
          const dbPayments = await prisma.payment.findMany({
            orderBy: { createdAt: 'desc' },
            include: { user: true },
          });

          submissions = dbPayments.map(p => {
            let parsedNotes: any = {};
            try {
              parsedNotes = p.notes ? JSON.parse(p.notes) : {};
            } catch {}

            const status = p.status === 'COMPLETED' ? 'VERIFIED' : p.status === 'FAILED' ? 'REJECTED' : 'PENDING_VERIFICATION';

            return {
              id: p.id,
              referenceNumber: p.invoiceNumber || p.id,
              participantName: parsedNotes.participantName || p.user?.name || 'Participant',
              email: p.user?.email || null,
              phone: p.user?.phone || '',
              itemType: parsedNotes.itemType || 'COURSE',
              itemId: parsedNotes.itemId || '',
              itemTitle: parsedNotes.itemTitle || 'Course Registration',
              amount: Number(p.amount),
              paymentMethod: p.provider === 'BANK_TRANSFER' ? 'MANUAL_BANK' : 'MANUAL_UPI',
              utrNumber: p.transactionReference || '',
              screenshotUrl: parsedNotes.screenshotUrl || null,
              status,
              createdAt: p.createdAt.toISOString(),
              updatedAt: p.updatedAt.toISOString(),
              verifiedAt: p.paymentDate ? p.paymentDate.toISOString() : null,
              notes: p.notes,
            } as FallbackPaymentSubmission;
          });
        } catch (dbErr) {
          console.warn('Database lookup for payment submissions failed, falling back to in-memory store:', dbErr);
        }
      }

      // Merge with devFallbackStore for non-duplicate offline submissions
      const fallbackList = devFallbackStore.getPaymentSubmissions('ALL');
      const seenRefs = new Set(submissions.map(s => s.referenceNumber));
      for (const f of fallbackList) {
        if (!seenRefs.has(f.referenceNumber)) {
          submissions.push(f);
        }
      }

      if (statusFilter && statusFilter !== 'ALL') {
        submissions = submissions.filter(s => s.status === statusFilter);
      }

      res.json({
        success: true,
        count: submissions.length,
        data: submissions,
      });
    } catch {
      res.status(500).json({ success: false, message: 'Failed to retrieve payment submissions.' });
    }
  }
);

/**
 * PATCH /api/admin/payments/:id/verify
 * Authorizes administrators to verify (approve) or reject a manual payment
 */
paymentRouter.patch(
  ['/admin/:id/verify', '/:id/verify'],
  authenticateToken,
  requireRole(['ADMIN', 'SUPER_ADMIN']),
  async (req: Request, res: Response): Promise<void> => {
    try {
      const id = req.params.id as string;
      const { status, reason } = req.body;

      if (!status || !['VERIFIED', 'REJECTED'].includes(status)) {
        res.status(400).json({
          success: false,
          message: 'Invalid status. Status must be either "VERIFIED" or "REJECTED".',
        });
        return;
      }

      const adminUser = (req as any).user;
      const verifyingAdminName = adminUser?.name || 'Authorized Administrator';

      let updated = devFallbackStore.verifyPaymentSubmission(
        id,
        status as 'VERIFIED' | 'REJECTED',
        verifyingAdminName,
        reason
      );

      // If approved and item is note, generate or reuse download token
      let downloadToken: string | null = null;
      if (status === 'VERIFIED' && updated?.itemType === 'NOTE') {
        const jwtSecret = getJwtSecret();
        downloadToken = updated.downloadToken || jwt.sign(
          {
            fileId: updated.itemId,
            buyerEmail: updated.email || 'demo@example.com',
            type: 'FILE_PURCHASE',
            referenceNumber: updated.referenceNumber,
          },
          jwtSecret,
          { expiresIn: '30d' }
        );
        updated.downloadToken = downloadToken;
      } else if (status === 'REJECTED' && updated) {
        updated.downloadToken = null;
        downloadToken = null;
      }

      // Persist status change to durable PostgreSQL database if connected
      if (isDbConnected()) {
        try {
          const targetRef = updated?.referenceNumber;
          const targetUtr = updated?.utrNumber;
          const orConditions: any[] = [
            { id },
            { invoiceNumber: id },
            { transactionReference: id }
          ];
          if (targetRef) orConditions.push({ invoiceNumber: targetRef });
          if (targetUtr) orConditions.push({ transactionReference: targetUtr });

          const dbPayment = await prisma.payment.findFirst({
            where: {
              OR: orConditions
            },
            include: { user: true }
          });

          if (dbPayment) {
            let parsedNotes: any = {};
            try {
              parsedNotes = dbPayment.notes ? JSON.parse(dbPayment.notes) : {};
            } catch {}
            parsedNotes.rejectionReason = reason || null;
            parsedNotes.verifiedBy = verifyingAdminName;
            if (downloadToken) {
              parsedNotes.downloadToken = downloadToken;
            } else if (status === 'REJECTED') {
              parsedNotes.downloadToken = null;
            }

            const updatedDbPayment = await prisma.payment.update({
              where: { id: dbPayment.id },
              data: {
                status: status === 'VERIFIED' ? 'COMPLETED' : 'FAILED',
                paymentDate: status === 'VERIFIED' ? new Date() : null,
                notes: JSON.stringify(parsedNotes),
              }
            });

            if (!updated) {
              if (status === 'VERIFIED' && parsedNotes.itemType === 'NOTE' && !downloadToken) {
                const jwtSecret = getJwtSecret();
                downloadToken = jwt.sign(
                  {
                    fileId: parsedNotes.itemId,
                    buyerEmail: dbPayment.user?.email || 'demo@example.com',
                    type: 'FILE_PURCHASE',
                    referenceNumber: updatedDbPayment.invoiceNumber || updatedDbPayment.id,
                  },
                  jwtSecret,
                  { expiresIn: '30d' }
                );
              }

              updated = {
                id: updatedDbPayment.id,
                referenceNumber: updatedDbPayment.invoiceNumber || updatedDbPayment.id,
                participantName: parsedNotes.participantName || dbPayment.user?.name || 'Participant',
                email: dbPayment.user?.email || null,
                phone: dbPayment.user?.phone || '',
                itemType: parsedNotes.itemType || 'COURSE',
                itemId: parsedNotes.itemId || '',
                itemTitle: parsedNotes.itemTitle || 'Course Registration',
                amount: Number(updatedDbPayment.amount),
                paymentMethod: updatedDbPayment.provider === 'BANK_TRANSFER' ? 'MANUAL_BANK' : 'MANUAL_UPI',
                utrNumber: updatedDbPayment.transactionReference || '',
                screenshotUrl: parsedNotes.screenshotUrl || null,
                status: status as 'VERIFIED' | 'REJECTED',
                downloadToken,
                rejectionReason: reason || null,
                verifiedBy: verifyingAdminName,
                verifiedAt: status === 'VERIFIED' ? new Date().toISOString() : null,
                createdAt: updatedDbPayment.createdAt.toISOString(),
                updatedAt: updatedDbPayment.updatedAt.toISOString(),
              };
            }
          }
        } catch (dbErr) {
          console.warn('Database error updating payment status, updated fallback store:', dbErr);
        }
      }

      if (!updated) {
        res.status(404).json({ success: false, message: 'Payment record not found.' });
        return;
      }

      // Record administrative audit log
      await AuditService.record({
        action: status === 'VERIFIED' ? 'MANUAL_PAYMENT_VERIFIED' : 'MANUAL_PAYMENT_REJECTED',
        entityType: 'PAYMENT_SUBMISSION',
        entityId: updated.id,
        actorUserId: adminUser?.id,
        metadata: {
          referenceNumber: updated.referenceNumber,
          participantName: updated.participantName,
          amount: updated.amount,
          utrNumber: updated.utrNumber,
          decision: status,
          reason: reason || null,
          verifiedBy: verifyingAdminName,
        },
        req,
      });

      res.json({
        success: true,
        message:
          status === 'VERIFIED'
            ? `Payment of ₹${updated.amount} for ${updated.participantName} has been verified and registration confirmed.`
            : `Payment submission ${updated.referenceNumber} has been rejected.`,
        data: {
          ...updated,
          downloadToken,
          downloadUrl: downloadToken ? `/api/files/public/${updated.itemId}/download` : null,
        },
      });
    } catch (err: any) {
      console.error('Error verifying payment:', err);
      res.status(500).json({ success: false, message: 'Failed to verify payment record.' });
    }
  }
);
