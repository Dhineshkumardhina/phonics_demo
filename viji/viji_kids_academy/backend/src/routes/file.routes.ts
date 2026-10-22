import { Router, Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import jwt from 'jsonwebtoken';
import { prisma, isDbConnected } from '../db';
import { authenticateToken, requireRole, getJwtSecret } from '../middleware/auth';
import {
  SecurityContextRequest,
  resolveAuthContext,
  logAudit,
} from '../middleware/rbac';
import {
  secureUpload,
  validateAndSaveFile,
  verifyPathSafety,
  UPLOAD_STORAGE_DIR,
} from '../middleware/fileSecurity';
import { StorageService } from '../services/storage.service';
import { devFallbackStore } from '../utils/devFallbackStore';
import { updateCatalogItem } from './payment.routes';

export const fileRouter = Router();

// =========================================================================
// 1. PUBLIC COMMON RESOURCES & DOWNLOADS (NO AUTH REQUIRED)
// =========================================================================

/**
 * GET /api/files/public
 * Retrieve all public documents, practice sheets, sound charts, flashcards, syllabi, and notes.
 */
fileRouter.get('/public', async (req: Request, res: Response): Promise<void> => {
  try {
    const { category, courseId, search } = req.query as {
      category?: string;
      courseId?: string;
      search?: string;
    };

    let whereClause: any = { isPrivate: false };

    if (category && category !== 'ALL') {
      whereClause.fileCategory = category;
    }
    if (courseId && courseId !== 'ALL') {
      whereClause.courseId = courseId;
    }
    if (search) {
      whereClause.OR = [
        { originalName: { contains: search, mode: 'insensitive' } },
        { sanitizedName: { contains: search, mode: 'insensitive' } },
        { fileCategory: { contains: search, mode: 'insensitive' } },
      ];
    }

    const files = await prisma.uploadedFile.findMany({
      where: whereClause,
      include: {
        course: { select: { id: true, title: true, code: true, level: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    const dbFileIds = new Set(files.map((f) => f.id));
    let fallbackFiles = devFallbackStore.getUploadedFiles().filter((f) => !f.isPrivate && !dbFileIds.has(f.id));
    if (category && category !== 'ALL') {
      fallbackFiles = fallbackFiles.filter((f) => f.fileCategory === category);
    }
    if (courseId && courseId !== 'ALL') {
      fallbackFiles = fallbackFiles.filter((f) => f.courseId === courseId);
    }
    if (search) {
      const q = search.toLowerCase();
      fallbackFiles = fallbackFiles.filter(
        (f) =>
          f.originalName.toLowerCase().includes(q) ||
          f.sanitizedName.toLowerCase().includes(q) ||
          f.fileCategory.toLowerCase().includes(q)
      );
    }

    const mappedDbFiles = files.map((f) => ({
      id: f.id,
      title: f.originalName,
      fileName: f.sanitizedName,
      category: f.fileCategory,
      mimeType: f.mimeType,
      sizeBytes: f.sizeBytes,
      downloadCount: f.downloadCount,
      price: Number(f.price) || 0,
      isPaid: Number(f.price) > 0,
      courseId: f.courseId,
      courseTitle: f.course?.title || null,
      courseCode: f.course?.code || null,
      courseLevel: f.course?.level || null,
      allowDownload: f.allowDownload,
      createdAt: f.createdAt.toISOString(),
      imageUrl: (f as any).imageUrl || null,
      itemType: (f as any).itemType || (['STUDY_KIT', 'PRODUCT', 'WORKBOOK'].includes(f.fileCategory) ? 'PRODUCT' : 'DOCUMENT'),
      badge: (f as any).badge || null,
      description: (f as any).description || '',
    }));

    const mappedFallbackFiles = fallbackFiles.map((f) => ({
      id: f.id,
      title: f.originalName,
      fileName: f.sanitizedName,
      category: f.fileCategory,
      mimeType: f.mimeType,
      sizeBytes: f.sizeBytes,
      downloadCount: f.downloadCount,
      price: Number(f.price) || 0,
      isPaid: Number(f.price) > 0,
      courseId: f.courseId || null,
      courseTitle: null,
      courseCode: null,
      courseLevel: null,
      allowDownload: f.allowDownload,
      createdAt: f.createdAt,
      imageUrl: f.imageUrl || null,
      itemType: f.itemType || (['STUDY_KIT', 'PRODUCT', 'WORKBOOK'].includes(f.fileCategory) ? 'PRODUCT' : 'DOCUMENT'),
      badge: f.badge || null,
      description: f.description || '',
    }));

    res.json({
      success: true,
      data: [...mappedDbFiles, ...mappedFallbackFiles],
    });
  } catch {
    console.warn('Database query unavailable for public files, returning fallback list from store');
    let fallbackFiles = devFallbackStore.getUploadedFiles().filter((f) => !f.isPrivate);
    const { category, courseId, search } = req.query as {
      category?: string;
      courseId?: string;
      search?: string;
    };
    if (category && category !== 'ALL') {
      fallbackFiles = fallbackFiles.filter((f) => f.fileCategory === category);
    }
    if (courseId && courseId !== 'ALL') {
      fallbackFiles = fallbackFiles.filter((f) => f.courseId === courseId);
    }
    if (search) {
      const q = search.toLowerCase();
      fallbackFiles = fallbackFiles.filter(
        (f) =>
          f.originalName.toLowerCase().includes(q) ||
          f.sanitizedName.toLowerCase().includes(q) ||
          f.fileCategory.toLowerCase().includes(q)
      );
    }
    res.json({
      success: true,
      data: fallbackFiles.map((f) => ({
        id: f.id,
        title: f.originalName,
        fileName: f.sanitizedName,
        category: f.fileCategory,
        mimeType: f.mimeType,
        sizeBytes: f.sizeBytes,
        downloadCount: f.downloadCount,
        price: Number(f.price) || 0,
        isPaid: Number(f.price) > 0,
        courseId: f.courseId || null,
        courseTitle: null,
        courseCode: null,
        courseLevel: null,
        allowDownload: f.allowDownload,
        createdAt: f.createdAt,
        imageUrl: f.imageUrl || null,
        itemType: f.itemType || (['STUDY_KIT', 'PRODUCT', 'WORKBOOK'].includes(f.fileCategory) ? 'PRODUCT' : 'DOCUMENT'),
        badge: f.badge || null,
        description: f.description || '',
      })),
    });
  }
});

/**
 * POST /api/files/public/:id/purchase
 * Process or record user payment / unlock for a paid study note or worksheet.
 * Generates an authorized download token ONLY after verifying authentic payment.
 */
fileRouter.post('/public/:id/purchase', async (req: Request, res: Response): Promise<void> => {
  try {
    const id = req.params.id as string;
    const { buyerName, buyerEmail, buyerPhone, paymentMethod, transactionReference } = req.body;

    let file: any = null;
    try {
      file = await prisma.uploadedFile.findUnique({
        where: { id },
        include: { course: true },
      });
    } catch {
      // Database query error, fall through to store
    }

    if (!file) {
      const fallback = devFallbackStore.getUploadedFiles().find((f) => f.id === id);
      if (fallback) {
        file = {
          ...fallback,
          course: null,
          createdAt: new Date(fallback.createdAt),
        };
      } else if (id === 'res-jolly-phonics-decodable-stories-99') {
        file = {
          id: 'res-jolly-phonics-decodable-stories-99',
          originalName: 'jolly_phonics_decodable_stories_groups_1_to_7.pdf',
          price: 99,
          isPrivate: false,
        };
      } else if (id === 'res-jolly-phonics-long-vowel-sounds') {
        file = {
          id: 'res-jolly-phonics-long-vowel-sounds',
          originalName: 'jolly_phonics_long_vowel_sounds_and_spellings_guide.pdf',
          price: 0,
          isPrivate: false,
        };
      }
    }

    if (!file || file.isPrivate) {
      res.status(404).json({ success: false, message: 'Resource not found or is private' });
      return;
    }

    const priceNum = Number(file.price) || 0;
    const jwtSecret = getJwtSecret();

    // 1. Free Study Material: Immediate Access Allowed (Requirement 8)
    if (priceNum <= 0) {
      const downloadToken = jwt.sign(
        {
          fileId: file.id,
          buyerEmail: (buyerEmail || 'guest@vijiskids.com').trim().toLowerCase(),
          type: 'FREE_RESOURCE',
        },
        jwtSecret,
        { expiresIn: '30d' }
      );

      res.status(200).json({
        success: true,
        message: 'Free study material ready for download.',
        data: {
          fileId: file.id,
          title: file.originalName,
          price: 0,
          downloadToken,
          downloadUrl: `/api/files/public/${file.id}/download?token=${downloadToken}`,
        },
      });
      return;
    }

    // 2. Paid Resource: Transaction Reference is Required (Requirements 1, 3)
    const cleanRef = transactionReference ? String(transactionReference).trim() : '';
    if (!cleanRef || cleanRef.length < 4) {
      res.status(402).json({
        success: false,
        code: 'PAYMENT_REQUIRED',
        message: `Payment of ₹${priceNum} is required to download this verified study material. Please complete payment via UPI or online gateway.`,
        price: priceNum,
        fileId: file.id,
        title: file.originalName,
      });
      return;
    }

    // 3. Look up Payment Record across stores
    const fallbackSub = devFallbackStore.getPaymentSubmissionByRef(cleanRef);

    let dbPayment: any = null;
    if (isDbConnected()) {
      try {
        dbPayment = await prisma.payment.findFirst({
          where: {
            OR: [
              { transactionReference: cleanRef },
              { invoiceNumber: cleanRef },
              { id: cleanRef },
            ],
          },
          include: { user: true },
        });
      } catch (err) {
        console.warn('DB payment lookup error:', err);
      }
    }

    // 4. If No Existing Payment Record Found:
    // Do NOT issue token! Record as a pending submission for administrator verification (Requirements 1, 5)
    if (!fallbackSub && !dbPayment) {
      const trackingRef = `VKA-${Date.now().toString(36).toUpperCase()}-${Math.floor(1000 + Math.random() * 9000)}`;
      devFallbackStore.addPaymentSubmission({
        referenceNumber: trackingRef,
        participantName: (buyerName || 'Valued Parent').trim(),
        email: buyerEmail ? buyerEmail.trim() : null,
        phone: (buyerPhone || '').trim(),
        itemType: 'NOTE',
        itemId: file.id,
        itemTitle: file.originalName,
        amount: priceNum,
        paymentMethod: (paymentMethod === 'MANUAL_BANK' ? 'MANUAL_BANK' : 'MANUAL_UPI') as any,
        utrNumber: cleanRef,
        status: 'PENDING_VERIFICATION',
        notes: `Resource purchase submission for ${file.originalName}`,
      });

      if (isDbConnected() && buyerEmail) {
        try {
          let user = await prisma.user.findUnique({ where: { email: buyerEmail.trim() } });
          if (user) {
            await prisma.payment.create({
              data: {
                userId: user.id,
                amount: priceNum,
                currency: 'INR',
                provider: paymentMethod === 'MANUAL_BANK' ? 'BANK_TRANSFER' : 'MANUAL',
                transactionReference: cleanRef,
                status: 'PENDING',
                paymentDate: null,
                invoiceNumber: trackingRef,
                notes: JSON.stringify({
                  fileId: file.id,
                  title: file.originalName,
                  buyerName,
                  buyerEmail,
                  buyerPhone,
                }),
              },
            });
          }
        } catch (dbErr) {
          console.warn('Could not record pending payment in database:', dbErr);
        }
      }

      await logAudit({
        action: 'SUBMIT_RESOURCE_PAYMENT_PENDING',
        entityType: 'UploadedFile',
        entityId: file.id,
        details: {
          title: file.originalName,
          price: priceNum,
          buyerName,
          buyerEmail,
          txnRef: cleanRef,
        },
      });

      res.status(402).json({
        success: false,
        code: 'PAYMENT_PENDING_VERIFICATION',
        message: 'Your payment details have been submitted and are awaiting administrator verification. Download access will be unlocked once approved.',
        data: {
          fileId: file.id,
          title: file.originalName,
          price: priceNum,
          transactionReference: cleanRef,
          status: 'PENDING_VERIFICATION',
        },
      });
      return;
    }

    // 5. Existing Record Found: Verify Record Parameters
    const paymentStatus = fallbackSub
      ? fallbackSub.status
      : (dbPayment.status === 'COMPLETED' ? 'VERIFIED' : dbPayment.status === 'FAILED' ? 'REJECTED' : 'PENDING_VERIFICATION');
    const recordAmount = fallbackSub ? fallbackSub.amount : Number(dbPayment.amount);
    const recordEmail = fallbackSub ? fallbackSub.email : dbPayment.user?.email;
    let recordItemId = fallbackSub ? fallbackSub.itemId : null;

    if (!recordItemId && dbPayment?.notes) {
      try {
        const parsed = JSON.parse(dbPayment.notes);
        recordItemId = parsed.itemId || parsed.fileId || null;
      } catch {}
    }

    // Status Check: Must be VERIFIED / COMPLETED (Requirements 2, 6)
    if (paymentStatus === 'REJECTED' || (dbPayment && (dbPayment.status === 'FAILED' || dbPayment.status === 'REFUNDED'))) {
      res.status(403).json({
        success: false,
        code: 'PAYMENT_REJECTED',
        message: 'Payment verification was rejected or failed. Please contact academy support with your payment receipt.',
      });
      return;
    }

    if (paymentStatus === 'PENDING_VERIFICATION' || (dbPayment && dbPayment.status === 'PENDING')) {
      res.status(402).json({
        success: false,
        code: 'PAYMENT_PENDING_VERIFICATION',
        message: 'Your payment details are currently awaiting administrator verification. Download access will be unlocked once approved.',
        data: {
          fileId: file.id,
          transactionReference: cleanRef,
          status: 'PENDING_VERIFICATION',
        },
      });
      return;
    }

    if (paymentStatus !== 'VERIFIED') {
      res.status(402).json({
        success: false,
        code: 'PAYMENT_UNVERIFIED',
        message: 'Payment verification is required before download access can be granted.',
      });
      return;
    }

    // Authenticity Check for Online Gateway: must be verified by PayU or Admin, not self-asserted (Requirements 4, 5)
    if (fallbackSub && fallbackSub.paymentMethod === 'ONLINE_GATEWAY') {
      const isUnverifiedGateway = !fallbackSub.verifiedBy || fallbackSub.verifiedBy.includes('Auto-Verified');
      if (isUnverifiedGateway) {
        res.status(403).json({
          success: false,
          code: 'PAYMENT_VERIFICATION_REQUIRED',
          message: 'Payment verification is required before download access can be granted. Please contact academy support with your payment receipt.',
        });
        return;
      }
    }

    // Item Association Check: Must match this file or cart containing this file (Requirement 7)
    if (recordItemId && recordItemId !== file.id && recordItemId !== 'cart-order') {
      res.status(403).json({
        success: false,
        code: 'PAYMENT_ITEM_MISMATCH',
        message: 'This payment reference is associated with another course or item, not this study material.',
      });
      return;
    }

    // Amount Check: Amount must cover resource price (Requirement 3)
    if (recordAmount < priceNum) {
      res.status(403).json({
        success: false,
        code: 'PAYMENT_AMOUNT_INSUFFICIENT',
        message: `Verified payment amount (₹${recordAmount}) is less than the required price (₹${priceNum}).`,
      });
      return;
    }

    // User / Buyer Identity Check: Prevent Cross-User UTR Hijacking (Requirement 7)
    if (buyerEmail && recordEmail) {
      const cleanBuyerEmail = buyerEmail.trim().toLowerCase();
      const cleanRecordEmail = recordEmail.trim().toLowerCase();
      if (cleanBuyerEmail !== cleanRecordEmail) {
        res.status(403).json({
          success: false,
          code: 'PAYMENT_USER_MISMATCH',
          message: 'This transaction reference belongs to a different email address.',
        });
        return;
      }
    }

    // 6. All Verifications Passed! Issue cryptographically signed download token (Requirements 1, 2, 10)
    const verifiedBuyerEmail = (buyerEmail || recordEmail || 'guest@vijiskids.com').trim().toLowerCase();
    const downloadToken = jwt.sign(
      {
        fileId: file.id,
        buyerEmail: verifiedBuyerEmail,
        type: 'FILE_PURCHASE',
        txnRef: cleanRef,
        amount: priceNum,
      },
      jwtSecret,
      { expiresIn: '30d' }
    );

    if (fallbackSub) {
      fallbackSub.downloadToken = downloadToken;
    }

    await logAudit({
      action: 'PURCHASE_FILE_RESOURCE_VERIFIED',
      entityType: 'UploadedFile',
      entityId: file.id,
      details: {
        title: file.originalName,
        price: priceNum,
        buyerName,
        buyerEmail: verifiedBuyerEmail,
        txnRef: cleanRef,
        paymentMethod: fallbackSub?.paymentMethod || 'VERIFIED_RECORD',
      },
    });

    res.status(200).json({
      success: true,
      message: `Payment of ₹${priceNum} confirmed! Download unlocked.`,
      data: {
        fileId: file.id,
        title: file.originalName,
        price: priceNum,
        transactionReference: cleanRef,
        downloadToken,
        downloadUrl: `/api/files/public/${file.id}/download?token=${downloadToken}`,
      },
    });
  } catch (error: any) {
    console.error('Error processing resource purchase:', error);
    res.status(500).json({ success: false, message: error.message || 'Failed to process purchase' });
  }
});

/**
 * GET /api/files/public/:id/download
 * Public Direct Stream Download for Public Resources
 * Requires purchase token if the resource has a price > 0.
 */
fileRouter.get('/public/:id/download', async (req: Request, res: Response): Promise<void> => {
  try {
    const id = req.params.id as string;
    let file: any = null;
    let isDbRecord = false;
    try {
      file = await prisma.uploadedFile.findUnique({
        where: { id },
        include: { course: true },
      });
      if (file) isDbRecord = true;
    } catch {
      // Database query error, fall through to store
    }

    if (!file) {
      const fallback = devFallbackStore.getUploadedFiles().find(f => f.id === id);
      if (fallback) {
        file = {
          ...fallback,
          course: null,
          createdAt: new Date(fallback.createdAt),
        };
      }
    }

    if (!file || file.isPrivate) {
      res.status(404).json({ success: false, message: 'Public resource not found or private' });
      return;
    }

    const priceNum = Number(file.price) || 0;
    if (priceNum > 0) {
      const token = req.query.token as string;
      let authorized = false;

      if (token) {
        try {
          const decoded: any = jwt.verify(token, getJwtSecret());
          if (decoded && decoded.fileId === id) {
            // Check if payment was revoked or rejected after token issuance (Requirement 6)
            const ref = decoded.txnRef || decoded.referenceNumber;
            if (ref) {
              const sub = devFallbackStore.getPaymentSubmissionByRef(ref);
              if (sub && (sub.status === 'REJECTED' || sub.status === 'PENDING_VERIFICATION')) {
                authorized = false;
              } else {
                authorized = true;
              }
            } else {
              authorized = true;
            }
          }
        } catch {
          authorized = false;
        }
      }

      // Allow authenticated admin, teacher, or staff to download directly
      const authHeader = req.headers.authorization;
      if (!authorized && authHeader) {
        try {
          const authToken = authHeader.split(' ')[1];
          const userPayload: any = jwt.verify(authToken, getJwtSecret());
          if (userPayload && ['SUPER_ADMIN', 'ADMIN', 'TEACHER'].includes(userPayload.role)) {
            authorized = true;
          }
        } catch {
          // invalid token
        }
      }

      if (!authorized) {
        res.status(402).json({
          success: false,
          code: 'PAYMENT_REQUIRED',
          message: `Payment of ₹${priceNum} is required to download this verified study material.`,
          price: priceNum,
          fileId: id,
          title: file.originalName,
        });
        return;
      }
    }

    // Increment download counter safely
    try {
      if (isDbConnected() && isDbRecord) {
        await prisma.uploadedFile.update({
          where: { id },
          data: { downloadCount: { increment: 1 } },
        });
      } else {
        const devFile = devFallbackStore.getUploadedFiles().find(f => f.id === id);
        if (devFile) {
          devFile.downloadCount = (devFile.downloadCount || 0) + 1;
        }
      }
    } catch {
      // Offline fallback: increment counter in dev store if available
      const devFile = devFallbackStore.getUploadedFiles().find(f => f.id === id);
      if (devFile) {
        devFile.downloadCount = (devFile.downloadCount || 0) + 1;
      }
    }

    const storageKey = file.storageKey || file.storagePath;
    if (StorageService.isR2Configured()) {
      const signedUrl = await StorageService.getSignedDownloadUrl(storageKey, 900);
      if (signedUrl) {
        res.redirect(302, signedUrl);
        return;
      }
    }

    const filename = path.basename(file.storagePath || file.sanitizedName || '');
    const candidatePaths = [
      path.resolve(UPLOAD_STORAGE_DIR, filename),
      path.resolve(UPLOAD_STORAGE_DIR, file.storagePath || ''),
      path.resolve(process.cwd(), '../public/downloads', filename),
      path.resolve(process.cwd(), 'public/downloads', filename),
      path.resolve(process.cwd(), '../../public/downloads', filename),
    ];

    let resolvedPath: string | null = null;
    for (const p of candidatePaths) {
      if (p && fs.existsSync(p)) {
        resolvedPath = p;
        break;
      }
    }

    if (!resolvedPath || !verifyPathSafety(resolvedPath)) {
      // If disk file doesn't exist, create a virtual text stream for note files
      res.setHeader('Content-Type', file.mimeType || 'text/plain');
      res.setHeader('Content-Disposition', `attachment; filename="${encodeURIComponent(file.sanitizedName)}"`);
      res.send(`Viji Phonics Academy - Resource: ${file.originalName}\n\nCategory: ${file.fileCategory}\nCourse: ${file.course?.title || 'General'}\nDate: ${file.createdAt ? (file.createdAt instanceof Date ? file.createdAt.toISOString() : file.createdAt) : new Date().toISOString()}`);
      return;
    }

    res.setHeader('Content-Type', file.mimeType || 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${encodeURIComponent(file.sanitizedName)}"`);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'public, max-age=3600');

    const fileStream = fs.createReadStream(resolvedPath);
    fileStream.pipe(res);
  } catch (error) {
    console.error('Error downloading public file:', error);
    res.status(500).json({ success: false, message: 'Failed to download public file' });
  }
});

// =========================================================================
// 2. AUTHENTICATED FILE OPERATIONS & ADMIN MANAGEMENT
// =========================================================================

// Apply authentication to all endpoints below
fileRouter.use(authenticateToken);

/**
 * GET /api/files/admin/all
 * List all files (public and private) for Admin management
 */
fileRouter.get('/admin/all', requireRole(['SUPER_ADMIN', 'ADMIN']), async (req: Request, res: Response): Promise<void> => {
  try {
    const files = await prisma.uploadedFile.findMany({
      include: {
        course: { select: { id: true, title: true, code: true, level: true } },
        uploader: { select: { name: true, email: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    const dbFileIds = new Set(files.map((f) => f.id));
    const fallbackFiles = devFallbackStore.getUploadedFiles().filter((f) => !dbFileIds.has(f.id));

    const mappedDbFiles = files.map((f) => ({
      id: f.id,
      title: f.originalName,
      fileName: f.sanitizedName,
      category: f.fileCategory,
      mimeType: f.mimeType,
      sizeBytes: f.sizeBytes,
      isPrivate: f.isPrivate,
      allowDownload: f.allowDownload,
      downloadCount: f.downloadCount,
      price: Number(f.price) || 0,
      isPaid: Number(f.price) > 0,
      courseId: f.courseId,
      courseTitle: f.course?.title || null,
      courseCode: f.course?.code || null,
      uploaderName: f.uploader?.name || 'Administrator',
      createdAt: f.createdAt.toISOString(),
      imageUrl: (f as any).imageUrl || null,
      itemType: (f as any).itemType || (['STUDY_KIT', 'PRODUCT', 'WORKBOOK'].includes(f.fileCategory) ? 'PRODUCT' : 'DOCUMENT'),
      badge: (f as any).badge || null,
      description: (f as any).description || '',
    }));

    const mappedFallbackFiles = fallbackFiles.map((f) => ({
      id: f.id,
      title: f.originalName,
      fileName: f.sanitizedName,
      category: f.fileCategory,
      mimeType: f.mimeType,
      sizeBytes: f.sizeBytes,
      isPrivate: f.isPrivate,
      allowDownload: f.allowDownload,
      downloadCount: f.downloadCount,
      price: Number(f.price) || 0,
      isPaid: Number(f.price) > 0,
      courseId: f.courseId || null,
      courseTitle: null,
      courseCode: null,
      uploaderName: 'Administrator',
      createdAt: f.createdAt,
      imageUrl: f.imageUrl || null,
      itemType: f.itemType || (['STUDY_KIT', 'PRODUCT', 'WORKBOOK'].includes(f.fileCategory) ? 'PRODUCT' : 'DOCUMENT'),
      badge: f.badge || null,
      description: f.description || '',
    }));

    res.json({
      success: true,
      data: [...mappedDbFiles, ...mappedFallbackFiles],
    });
  } catch {
    console.warn('Database query unavailable for admin files, returning fallback list from store');
    const fallbackFiles = devFallbackStore.getUploadedFiles();
    res.json({
      success: true,
      data: fallbackFiles.map((f) => ({
        id: f.id,
        title: f.originalName,
        fileName: f.sanitizedName,
        category: f.fileCategory,
        mimeType: f.mimeType,
        sizeBytes: f.sizeBytes,
        isPrivate: f.isPrivate,
        allowDownload: f.allowDownload,
        downloadCount: f.downloadCount,
        price: Number(f.price) || 0,
        isPaid: Number(f.price) > 0,
        courseId: f.courseId || null,
        courseTitle: null,
        courseCode: null,
        uploaderName: 'Administrator',
        createdAt: f.createdAt,
        imageUrl: f.imageUrl || null,
        itemType: f.itemType || (['STUDY_KIT', 'PRODUCT', 'WORKBOOK'].includes(f.fileCategory) ? 'PRODUCT' : 'DOCUMENT'),
        badge: f.badge || null,
        description: f.description || '',
      })),
    });
  }
});

/**
 * POST /api/files/admin/upload-resource
 * Admin Document & Resource Upload (Public or Course-Scoped)
 */
fileRouter.post(
  '/admin/upload-resource',
  requireRole(['SUPER_ADMIN', 'ADMIN']),
  (req, res, next) => {
    secureUpload.single('file')(req, res, (err: any) => {
      if (err) {
        if (err.code === 'LIMIT_FILE_SIZE') {
          res.status(413).json({
            success: false,
            code: 'FILE_TOO_LARGE',
            message: 'File size exceeds maximum global limit (100 MB)',
          });
          return;
        }
        res.status(400).json({ success: false, message: err.message || 'File upload parsing error' });
        return;
      }
      next();
    });
  },
  async (req: SecurityContextRequest, res: Response): Promise<void> => {
    try {
      if (!req.file) {
        res.status(400).json({ success: false, message: 'No file uploaded' });
        return;
      }

      const { title, category, courseId, isPublic, description, price } = req.body;

      const fileCategory = category || 'WORKSHEET';
      const isPrivate = isPublic === 'false' || isPublic === false;
      const subdir = courseId ? `courses/${courseId}` : 'public-resources';
      const priceNum = price !== undefined ? Math.max(0, parseFloat(price) || 0) : 0;

      const result = await validateAndSaveFile(req.file, subdir);

      if (!result.success || !result.data) {
        res.status(result.statusCode || 400).json({
          success: false,
          message: result.error || 'File validation failed',
        });
        return;
      }

      const fileData = result.data;
      const displayTitle = title ? title.trim() : req.file.originalname;

      let record: any;
      try {
        record = await prisma.uploadedFile.create({
          data: {
            storageKey: fileData.storageKey,
            originalName: displayTitle,
            sanitizedName: fileData.sanitizedFilename,
            mimeType: fileData.detectedMime,
            sizeBytes: req.file.buffer.length,
            fileCategory,
            storagePath: fileData.relativeStoragePath,
            uploaderId: req.user!.id,
            courseId: courseId && courseId !== 'NONE' ? courseId : null,
            isPrivate,
            allowDownload: true,
            price: priceNum,
          },
        });
        devFallbackStore.addUploadedFile({
          id: record.id,
          storageKey: fileData.storageKey,
          originalName: displayTitle,
          sanitizedName: fileData.sanitizedFilename,
          mimeType: fileData.detectedMime,
          sizeBytes: req.file.buffer.length,
          fileCategory,
          storagePath: fileData.relativeStoragePath,
          uploaderId: req.user?.id || 'admin',
          courseId: courseId && courseId !== 'NONE' ? courseId : null,
          isPrivate,
          allowDownload: true,
          downloadCount: 0,
          price: priceNum,
          description,
        });
        updateCatalogItem(record.id, { price: priceNum, title: displayTitle });
      } catch (dbErr) {
        console.warn('Prisma create unavailable, saving uploaded resource in dev fallback store:', dbErr);
        record = devFallbackStore.addUploadedFile({
          storageKey: fileData.storageKey,
          originalName: displayTitle,
          sanitizedName: fileData.sanitizedFilename,
          mimeType: fileData.detectedMime,
          sizeBytes: req.file.buffer.length,
          fileCategory,
          storagePath: fileData.relativeStoragePath,
          uploaderId: req.user?.id || 'admin',
          courseId: courseId && courseId !== 'NONE' ? courseId : null,
          isPrivate,
          allowDownload: true,
          downloadCount: 0,
          price: priceNum,
          description,
        });
      }

      try {
        await logAudit({
          userId: req.user!.id,
          action: 'ADMIN_UPLOAD_RESOURCE',
          entityType: 'UploadedFile',
          entityId: record.id,
          details: { title: displayTitle, category: fileCategory, isPrivate, courseId, description, price: priceNum },
        });
      } catch {}

      res.status(201).json({
        success: true,
        data: record,
        message: 'Resource uploaded successfully',
      });
    } catch (error: any) {
      console.error('Error in admin resource upload:', error);
      res.status(500).json({ success: false, message: error.message || 'Failed to upload resource' });
    }
  }
);

/**
 * POST /api/files/admin/create-note
 * Admin Create Text/Markdown Study Note Resource
 */
fileRouter.post('/admin/create-note', requireRole(['SUPER_ADMIN', 'ADMIN']), async (req: SecurityContextRequest, res: Response): Promise<void> => {
  try {
    const { title, content, category, courseId, isPublic, price } = req.body;

    if (!title || !content) {
      res.status(400).json({ success: false, message: 'Title and content are required for study notes' });
      return;
    }

    const noteTitle = title.trim();
    const fileCategory = category || 'STUDY_NOTE';
    const isPrivate = isPublic === 'false' || isPublic === false;
    const priceNum = price !== undefined ? Math.max(0, parseFloat(price) || 0) : 0;
    const sanitizedName = `${noteTitle.toLowerCase().replace(/[^a-z0-9]+/g, '_')}_notes.txt`;

    const buffer = Buffer.from(
      `========================================\nVIJI PHONICS ACADEMY - STUDY NOTE / GUIDE\n========================================\n\nTitle: ${noteTitle}\nCategory: ${fileCategory}\nPrice: ₹${priceNum}\nDate: ${new Date().toLocaleDateString()}\n\n----------------------------------------\n\n${content}\n\n----------------------------------------\n© Viji Phonics Academy. All rights reserved.`,
      'utf-8'
    );

    const uploadRes = await StorageService.uploadFile(buffer, sanitizedName, 'text/plain');

    let record: any;
    try {
      record = await prisma.uploadedFile.create({
        data: {
          storageKey: uploadRes.storageKey,
          originalName: noteTitle,
          sanitizedName,
          mimeType: 'text/plain',
          sizeBytes: buffer.length,
          fileCategory,
          storagePath: uploadRes.storageKey,
          uploaderId: req.user!.id,
          courseId: courseId && courseId !== 'NONE' ? courseId : null,
          isPrivate,
          allowDownload: true,
          price: priceNum,
        },
      });
      devFallbackStore.addUploadedFile({
        id: record.id,
        storageKey: uploadRes.storageKey,
        originalName: noteTitle,
        sanitizedName,
        mimeType: 'text/plain',
        sizeBytes: buffer.length,
        fileCategory,
        storagePath: uploadRes.storageKey,
        uploaderId: req.user?.id || 'admin',
        courseId: courseId && courseId !== 'NONE' ? courseId : null,
        isPrivate,
        allowDownload: true,
        downloadCount: 0,
        price: priceNum,
      });
      updateCatalogItem(record.id, { price: priceNum, title: noteTitle });
    } catch (dbErr) {
      console.warn('Prisma create unavailable, saving note to fallback store:', dbErr);
      record = devFallbackStore.addUploadedFile({
        storageKey: uploadRes.storageKey,
        originalName: noteTitle,
        sanitizedName,
        mimeType: 'text/plain',
        sizeBytes: buffer.length,
        fileCategory,
        storagePath: uploadRes.storageKey,
        uploaderId: req.user?.id || 'admin',
        courseId: courseId && courseId !== 'NONE' ? courseId : null,
        isPrivate,
        allowDownload: true,
        downloadCount: 0,
        price: priceNum,
      });
    }

    try {
      await logAudit({
        userId: req.user!.id,
        action: 'ADMIN_CREATE_NOTE',
        entityType: 'UploadedFile',
        entityId: record.id,
        details: { title: noteTitle, category: fileCategory, courseId, price: priceNum },
      });
    } catch {}

    res.status(201).json({
      success: true,
      data: record,
      message: 'Note resource created successfully',
    });
  } catch (error: any) {
    console.error('Error creating note resource:', error);
    res.status(500).json({ success: false, message: error.message || 'Failed to create note' });
  }
});

/**
 * PATCH /api/files/admin/:id
 * Admin Update Resource/Document Metadata (Title, Category, Course, Privacy, Price)
 */
fileRouter.patch('/admin/:id', requireRole(['SUPER_ADMIN', 'ADMIN']), async (req: SecurityContextRequest, res: Response): Promise<void> => {
  try {
    const id = req.params.id as string;
    const { title, category, courseId, isPublic, allowDownload, price, description, imageUrl, itemType, badge } = req.body;

    let updated: any = null;
    try {
      const file = await prisma.uploadedFile.findUnique({ where: { id } });
      if (file) {
        const updateData: any = {};
        if (title !== undefined) updateData.originalName = title.trim();
        if (category !== undefined) updateData.fileCategory = category;
        if (courseId !== undefined) updateData.courseId = courseId && courseId !== 'NONE' ? courseId : null;
        if (isPublic !== undefined) updateData.isPrivate = !(isPublic === true || isPublic === 'true');
        if (allowDownload !== undefined) updateData.allowDownload = allowDownload === true || allowDownload === 'true';
        if (price !== undefined) updateData.price = Math.max(0, parseFloat(price) || 0);

        updated = await prisma.uploadedFile.update({
          where: { id },
          data: updateData,
          include: {
            course: { select: { id: true, title: true, code: true } },
          },
        });
      } else {
        const adminUser = await prisma.user.findFirst({
          where: { role: { in: ['SUPER_ADMIN', 'ADMIN'] } },
        });
        const uploaderId = (req.user && req.user.id) || adminUser?.id;
        if (uploaderId) {
          const fallback = devFallbackStore.getUploadedFiles().find((f) => f.id === id);
          const baseTitle = title ? title.trim() : (fallback?.originalName || id);
          const baseName = fallback?.sanitizedName || `${baseTitle.replace(/[^a-zA-Z0-9._-]/g, '_')}.pdf`;

          updated = await prisma.uploadedFile.create({
            data: {
              id,
              storageKey: fallback?.storageKey || `file-${id}`,
              originalName: baseTitle,
              sanitizedName: baseName,
              mimeType: fallback?.mimeType || 'application/pdf',
              sizeBytes: fallback?.sizeBytes || 31481,
              fileCategory: category || fallback?.fileCategory || 'WORKSHEET',
              storagePath: fallback?.storagePath || `resources/${id}.pdf`,
              uploaderId,
              courseId: courseId && courseId !== 'NONE' ? courseId : (fallback?.courseId || null),
              isPrivate: isPublic !== undefined ? !(isPublic === true || isPublic === 'true') : (fallback ? fallback.isPrivate : false),
              allowDownload: allowDownload !== undefined ? (allowDownload === true || allowDownload === 'true') : (fallback ? fallback.allowDownload : true),
              price: price !== undefined ? Math.max(0, parseFloat(price) || 0) : (fallback?.price ? Number(fallback.price) : 0),
            },
            include: {
              course: { select: { id: true, title: true, code: true } },
            },
          });
        }
      }
    } catch (dbErr) {
      console.warn('Prisma update/create unavailable, updating fallback store:', dbErr);
    }

    const updateFallback: any = {};
    if (title !== undefined) updateFallback.originalName = title.trim();
    if (category !== undefined) updateFallback.fileCategory = category;
    if (courseId !== undefined) updateFallback.courseId = courseId && courseId !== 'NONE' ? courseId : null;
    if (isPublic !== undefined) updateFallback.isPrivate = !(isPublic === true || isPublic === 'true');
    if (allowDownload !== undefined) updateFallback.allowDownload = allowDownload === true || allowDownload === 'true';
    if (price !== undefined) updateFallback.price = Math.max(0, parseFloat(price) || 0);
    if (description !== undefined) updateFallback.description = description;
    if (imageUrl !== undefined) updateFallback.imageUrl = imageUrl;
    if (itemType !== undefined) updateFallback.itemType = itemType;
    if (badge !== undefined) updateFallback.badge = badge;

    // Always update devFallbackStore and payment catalog so live in-memory resolution immediately sees the updated price
    const fallbackUpdated = devFallbackStore.updateUploadedFile(id, updateFallback);
    if (price !== undefined || title !== undefined) {
      updateCatalogItem(id, {
        price: price !== undefined ? Math.max(0, parseFloat(price) || 0) : undefined,
        title: title ? title.trim() : undefined,
      });
    }

    if (!updated) {
      updated = fallbackUpdated;
    }

    if (!updated) {
      res.status(404).json({ success: false, message: 'Resource not found' });
      return;
    }

    try {
      await logAudit({
        userId: req.user!.id,
        action: 'UPDATE_FILE_RESOURCE',
        entityType: 'UploadedFile',
        entityId: id,
        details: { title, category, courseId, isPublic, price, imageUrl, itemType },
      });
    } catch {}

    res.json({ success: true, data: updated, message: 'Resource updated successfully' });
  } catch (error: any) {
    console.error('Error updating file resource:', error);
    res.status(500).json({ success: false, message: error.message || 'Failed to update resource' });
  }
});


/**
 * POST /api/files/upload
 * Secure File Upload with Deep Content Verification and RBAC Authorization
 */
fileRouter.post(
  '/upload',
  (req, res, next) => {
    secureUpload.single('file')(req, res, (err: any) => {
      if (err) {
        if (err.code === 'LIMIT_FILE_SIZE') {
          res.status(413).json({
            success: false,
            code: 'FILE_TOO_LARGE',
            message: 'File size exceeds maximum global limit (100 MB)',
          });
          return;
        }
        res.status(400).json({ success: false, message: err.message || 'File upload parsing error' });
        return;
      }
      next();
    });
  },
  async (req: SecurityContextRequest, res: Response): Promise<void> => {
    try {
      if (!req.file) {
        res.status(400).json({ success: false, message: 'No file payload provided' });
        return;
      }

      const { courseId, lessonId, assignmentId, submissionId, allowDownload } = req.body;
      const role = req.user!.role;
      const context = await resolveAuthContext(req);

      // ==========================================
      // UPLOAD AUTHORIZATION
      // ==========================================
      if (courseId) {
        const course = await prisma.course.findUnique({ where: { id: courseId } });
        if (!course) {
          res.status(404).json({ success: false, message: 'Associated course not found' });
          return;
        }

        // Teachers can only upload files for courses assigned to them
        if (role === 'TEACHER') {
          if (course.teacherId !== context.teacherProfileId) {
            res.status(403).json({
              success: false,
              code: 'BOLA_VIOLATION',
              message: 'Forbidden: Teachers can only upload materials for their assigned courses',
            });
            return;
          }
        } else if (role === 'STUDENT') {
          // Students can only upload files in connection with an assignment
          if (!assignmentId) {
            res.status(403).json({
              success: false,
              message: 'Students are only permitted to upload files for assignment submissions',
            });
            return;
          }
          if (!context.enrolledCourseIds?.includes(courseId)) {
            res.status(403).json({
              success: false,
              message: 'You are not enrolled in the course for this assignment',
            });
            return;
          }
        } else if (role !== 'SUPER_ADMIN' && role !== 'ADMIN') {
          res.status(403).json({ success: false, message: 'Unauthorized upload attempt' });
          return;
        }
      }

      // Context subdirectory for organization: courses/<courseId> or general
      const subdir = courseId ? `courses/${courseId}` : 'general';

      // Deep inspection & safe storage
      const result = await validateAndSaveFile(req.file, subdir);

      if (!result.success || !result.data) {
        res.status(result.statusCode || 400).json({
          success: false,
          code: 'FILE_VALIDATION_FAILED',
          message: result.error || 'File validation failed',
        });
        return;
      }

      const fileData = result.data;

      // Save database metadata
      const uploadedRecord = await prisma.uploadedFile.create({
        data: {
          storageKey: fileData.storageKey,
          originalName: req.file.originalname,
          sanitizedName: fileData.sanitizedFilename,
          mimeType: fileData.detectedMime,
          sizeBytes: req.file.buffer.length,
          fileCategory: fileData.category,
          storagePath: fileData.relativeStoragePath,
          uploaderId: req.user!.id,
          courseId: courseId || null,
          lessonId: lessonId || null,
          assignmentId: assignmentId || null,
          submissionId: submissionId || null,
          allowDownload: allowDownload !== undefined ? allowDownload === 'true' || allowDownload === true : true,
          isPrivate: true,
        },
      });

      // Audit Log
      await logAudit({
        userId: req.user!.id,
        action: 'UPLOAD_FILE',
        entityType: 'UploadedFile',
        entityId: uploadedRecord.id,
        details: {
          originalName: req.file.originalname,
          category: fileData.category,
          sizeBytes: req.file.buffer.length,
          courseId,
        },
      });

      res.status(201).json({
        success: true,
        data: {
          id: uploadedRecord.id,
          originalName: uploadedRecord.originalName,
          sanitizedName: uploadedRecord.sanitizedName,
          category: uploadedRecord.fileCategory,
          mimeType: uploadedRecord.mimeType,
          sizeBytes: uploadedRecord.sizeBytes,
          allowDownload: uploadedRecord.allowDownload,
          createdAt: uploadedRecord.createdAt.toISOString(),
        },
        message: 'File uploaded and validated successfully',
      });
    } catch (error) {
      console.error('Error during file upload:', error);
      res.status(500).json({ success: false, message: 'Internal server error during file upload' });
    }
  }
);

/**
 * GET /api/files/:id/download
 * Authorized Private File Download
 */
fileRouter.get('/:id/download', async (req: SecurityContextRequest, res: Response): Promise<void> => {
  try {
    const id = req.params.id as string;
    let file: any = null;
    try {
      file = await prisma.uploadedFile.findUnique({
        where: { id },
        include: {
          course: true,
          lesson: true,
        },
      });
    } catch {}

    if (!file) {
      const fallback = devFallbackStore.getUploadedFiles().find(f => f.id === id);
      if (fallback) {
        file = {
          ...fallback,
          course: fallback.courseId ? { id: fallback.courseId, teacherId: 'teacher-kavitha-id' } : null,
          lesson: null,
          createdAt: new Date(fallback.createdAt),
        };
      }
    }

    if (!file) {
      res.status(404).json({ success: false, message: 'Requested file not found' });
      return;
    }

    const role = req.user!.role;
    const context = await resolveAuthContext(req);

    // ==========================================
    // DOWNLOAD AUTHORIZATION
    // ==========================================
    if (role === 'SUPER_ADMIN' || role === 'ADMIN') {
      // Admin always allowed
    } else if (role === 'TEACHER') {
      // Teacher can download if course is assigned or uploaded by them
      const isAssignedCourse = Boolean(file.courseId && context.assignedCourseIds?.includes(file.courseId));
      const isCourseTeacher = Boolean(context.teacherProfileId && file.course?.teacherId === context.teacherProfileId);
      const isUploader = file.uploaderId === req.user!.id;
      if (!isUploader && !isCourseTeacher && !isAssignedCourse) {
        res.status(403).json({
          success: false,
          code: 'DOWNLOAD_FORBIDDEN',
          message: 'Teachers cannot access files for courses they do not manage',
        });
        return;
      }
    } else if (role === 'STUDENT') {
      // Student must be enrolled in the course if file is private or course-associated
      if (file.isPrivate || file.courseId) {
        if (!file.courseId || !context.enrolledCourseIds?.includes(file.courseId)) {
          res.status(403).json({
            success: false,
            code: 'ENROLLMENT_REQUIRED',
            message: 'You must be actively enrolled in this course to download this material',
          });
          return;
        }
      }

      // Check if download is explicitly disallowed by lesson or file
      if (file.allowDownload === false || (file.lesson && file.lesson.allowDownload === false)) {
        res.status(403).json({
          success: false,
          code: 'DOWNLOAD_DISABLED',
          message: 'Direct downloads are disabled for this learning material',
        });
        return;
      }

      // Check if associated lesson is published
      if (file.lesson && !file.lesson.isPublished) {
        res.status(403).json({
          success: false,
          message: 'This lesson material is currently unpublished',
        });
        return;
      }
    } else if (role === 'PARENT') {
      // Parent's child must be enrolled if file is private or course-associated
      if (file.isPrivate || file.courseId) {
        if (!file.courseId || !context.enrolledCourseIds?.includes(file.courseId)) {
          res.status(403).json({
            success: false,
            code: 'ENROLLMENT_REQUIRED',
            message: 'None of your registered children are enrolled in this course',
          });
          return;
        }
      }
    } else {
      res.status(403).json({ success: false, message: 'Unauthorized download' });
      return;
    }

    // Increment download counter
    try {
      await prisma.uploadedFile.update({
        where: { id },
        data: { downloadCount: { increment: 1 } },
      });
    } catch {
      devFallbackStore.updateUploadedFile(id, {
        downloadCount: ((file as any).downloadCount || 0) + 1,
      });
    }

    const storageKey = file.storageKey || file.storagePath;

    // Cloudflare R2 presigned signed URL integration
    if (StorageService.isR2Configured()) {
      const signedUrl = await StorageService.getSignedDownloadUrl(storageKey, 900);
      if (signedUrl) {
        res.redirect(302, signedUrl);
        return;
      }
    }

    // Resolve local path safely if running with local storage fallback
    const absolutePath = path.resolve(UPLOAD_STORAGE_DIR, file.storagePath);
    if (!verifyPathSafety(absolutePath) || !fs.existsSync(absolutePath)) {
      res.status(404).json({ success: false, message: 'File not found in storage' });
      return;
    }

    // Enforce security headers to prevent MIME sniffing and script execution
    res.setHeader('Content-Type', file.mimeType);
    res.setHeader('Content-Disposition', `attachment; filename="${encodeURIComponent(file.sanitizedName)}"`);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Security-Policy', "default-src 'none'");
    res.setHeader('Cache-Control', 'private, no-transform');

    const fileStream = fs.createReadStream(absolutePath);
    fileStream.pipe(res);
  } catch (error) {
    console.error('Error serving download:', error);
    res.status(500).json({ success: false, message: 'Failed to stream file download' });
  }
});

/**
 * GET /api/files/:id/stream
 * Authorized Inline Media Streaming (Videos/Audio/Images)
 */
fileRouter.get('/:id/stream', async (req: SecurityContextRequest, res: Response): Promise<void> => {
  try {
    const id = req.params.id as string;
    const file = await prisma.uploadedFile.findUnique({
      where: { id },
      include: { course: true, lesson: true },
    });

    if (!file) {
      res.status(404).json({ success: false, message: 'Media not found' });
      return;
    }

    const role = req.user!.role;
    const context = await resolveAuthContext(req);

    // Authorization check
    if (role === 'SUPER_ADMIN' || role === 'ADMIN') {
      // OK
    } else if (role === 'TEACHER') {
      if (file.uploaderId !== req.user!.id && file.course?.teacherId !== context.teacherProfileId) {
        res.status(403).json({ success: false, message: 'Forbidden' });
        return;
      }
    } else if (role === 'STUDENT' || role === 'PARENT') {
      if (file.isPrivate || file.courseId) {
        if (!file.courseId || !context.enrolledCourseIds?.includes(file.courseId)) {
          res.status(403).json({ success: false, code: 'ENROLLMENT_REQUIRED', message: 'Enrollment required' });
          return;
        }
      }
    }

    const storageKey = file.storageKey || file.storagePath;

    if (StorageService.isR2Configured()) {
      const signedUrl = await StorageService.getSignedDownloadUrl(storageKey, 1800);
      if (signedUrl) {
        res.redirect(302, signedUrl);
        return;
      }
    }

    const absolutePath = path.resolve(UPLOAD_STORAGE_DIR, file.storagePath);
    if (!verifyPathSafety(absolutePath) || !fs.existsSync(absolutePath)) {
      res.status(404).json({ success: false, message: 'Media file missing' });
      return;
    }

    const stat = fs.statSync(absolutePath);
    const fileSize = stat.size;
    const range = req.headers.range;

    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'private, max-age=3600');

    if (range) {
      const parts = range.replace(/bytes=/, '').split('-');
      const start = parseInt(parts[0], 10);
      const end = parts[1] ? parseInt(parts[1], 10) : fileSize - 1;
      const chunksize = end - start + 1;
      const fileStream = fs.createReadStream(absolutePath, { start, end });

      res.writeHead(206, {
        'Content-Range': `bytes ${start}-${end}/${fileSize}`,
        'Accept-Ranges': 'bytes',
        'Content-Length': chunksize,
        'Content-Type': file.mimeType,
      });
      fileStream.pipe(res);
    } else {
      res.writeHead(200, {
        'Content-Length': fileSize,
        'Content-Type': file.mimeType,
        'Content-Disposition': `inline; filename="${encodeURIComponent(file.sanitizedName)}"`,
      });
      fs.createReadStream(absolutePath).pipe(res);
    }
  } catch (error) {
    console.error('Error streaming media:', error);
    res.status(500).json({ success: false, message: 'Failed to stream media' });
  }
});

/**
 * DELETE /api/files/:id
 * Delete Uploaded File (SuperAdmin or assigned Teacher)
 */
fileRouter.delete('/:id', async (req: SecurityContextRequest, res: Response): Promise<void> => {
  try {
    const id = req.params.id as string;
    const file = await prisma.uploadedFile.findUnique({
      where: { id },
      include: { course: true },
    }).catch(() => null);

    const fallbackFile = devFallbackStore.getUploadedFiles().find((f) => f.id === id);

    if (!file && !fallbackFile) {
      res.status(404).json({ success: false, message: 'File not found' });
      return;
    }

    const role = req.user!.role;
    const context = await resolveAuthContext(req);

    if (role !== 'SUPER_ADMIN' && role !== 'ADMIN') {
      if (role !== 'TEACHER') {
        res.status(403).json({ success: false, message: 'You do not have permission to delete this file' });
        return;
      }
      if (file && file.course?.teacherId !== context.teacherProfileId && file.uploaderId !== req.user!.id) {
        res.status(403).json({ success: false, message: 'You do not have permission to delete this file' });
        return;
      }
    }

    // Delete object from Storage (Cloudflare R2, DB, or local)
    const storageKey = file?.storageKey || file?.storagePath || fallbackFile?.storageKey;
    if (storageKey) {
      await StorageService.deleteFile(storageKey).catch((err) => {
        console.warn('Failed to delete file from storage service:', err);
      });
    }

    if (file) {
      await prisma.uploadedFile.delete({ where: { id } }).catch(() => {});
    }
    if (fallbackFile) {
      devFallbackStore.deleteUploadedFile(id);
    }

    await logAudit({
      userId: req.user!.id,
      action: 'DELETE_FILE',
      entityType: 'UploadedFile',
      entityId: id,
      details: { originalName: file?.originalName || fallbackFile?.originalName, storageKey },
    }).catch(() => {});

    res.json({ success: true, message: 'File deleted successfully' });
  } catch (error) {
    console.error('Error deleting file:', error);
    res.status(500).json({ success: false, message: 'Failed to delete file' });
  }
});
