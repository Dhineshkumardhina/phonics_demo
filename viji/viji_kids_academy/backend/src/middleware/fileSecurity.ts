/* eslint-disable security/detect-non-literal-fs-filename */
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import multer from 'multer';
import { StorageService } from '../services/storage.service';

// Detect serverless or edge environment
const isServerless = !!(
  process.env.VERCEL ||
  process.env.AWS_LAMBDA_FUNCTION_NAME ||
  process.env.CF_PAGES ||
  typeof (globalThis as any).WebSocketPair !== 'undefined'
);

// Safe base directory resolution without assuming CommonJS __dirname
const baseDir = typeof process !== 'undefined' && process.cwd ? process.cwd() : '/tmp';
const uploadDirectoryName = process.env.DEMO_MODE === 'true' ? 'demo-uploads' : 'uploads';

// Root private storage directory
export const UPLOAD_STORAGE_DIR = isServerless
  ? path.join('/tmp', uploadDirectoryName)
  : path.resolve(baseDir, 'storage', uploadDirectoryName);

// Ensure base private storage directory exists (lazy — safe for serverless/edge cold starts)
try {
  if (fs.existsSync && !fs.existsSync(UPLOAD_STORAGE_DIR)) {
    fs.mkdirSync(UPLOAD_STORAGE_DIR, { recursive: true });
  }
} catch {
  // Gracefully ignored on read-only edge runtimes
}

/**
 * Maximum Allowed File Sizes (in bytes)
 */
export const FILE_SIZE_LIMITS = {
  IMAGE: 10 * 1024 * 1024,      // 10 MB
  PDF: 25 * 1024 * 1024,        // 25 MB
  DOCUMENT: 25 * 1024 * 1024,   // 25 MB
  VIDEO: 100 * 1024 * 1024,     // 100 MB
  MAX_OVERALL: 100 * 1024 * 1024 // 100 MB
};

/**
 * Blacklisted Dangerous File Extensions
 */
export const DANGEROUS_EXTENSIONS = new Set([
  '.exe', '.dll', '.bat', '.cmd', '.sh', '.bash', '.bin',
  '.php', '.phtml', '.php3', '.php4', '.php5', '.phps',
  '.jsp', '.jspx', '.asp', '.aspx', '.asa', '.asax',
  '.py', '.pl', '.cgi', '.js', '.mjs', '.cjs', '.vbs', '.vbe',
  '.ps1', '.ps2', '.scr', '.jar', '.war', '.ear',
  '.hta', '.svg', '.html', '.htm', '.xhtml', '.shtml',
  '.com', '.pif', '.msi', '.msp', '.reg', '.wsf', '.wsh'
]);

export type FileCategory = 'PDF' | 'IMAGE' | 'DOCUMENT' | 'VIDEO';

export interface ValidatedFileResult {
  category: FileCategory;
  detectedMime: string;
  extension: string;
  sanitizedFilename: string;
  storageKey: string;
  relativeStoragePath: string;
  absoluteStoragePath: string;
}

/**
 * Strips path traversal sequences, null bytes, and unsafe characters from filenames
 */
export function sanitizeFilename(rawName: string): string {
  if (!rawName) return 'unnamed_file';
  // Remove null bytes
  let clean = rawName.replace(/\0/g, '');
  // Extract basename to eliminate path components (directory traversal)
  clean = path.basename(clean);
  // Remove .. sequences and Windows-specific drive letters or stream markers
  clean = clean.replace(/\.\.+/g, '.').replace(/[:/\\]/g, '_');
  // Strip control characters and non-printable chars
  // eslint-disable-next-line no-control-regex
  clean = clean.replace(/[\x00-\x1F\x7F-\x9F]/g, '');
  // Keep only safe alphanumeric, dash, dot, and underscore
  clean = clean.replace(/[^a-zA-Z0-9._-]/g, '_');
  // Limit length
  if (clean.length > 100) {
    const ext = path.extname(clean);
    clean = clean.slice(0, 95) + ext;
  }
  return clean || 'file';
}

/**
 * Verifies that a resolved file path is strictly within the private upload storage directory
 */
export function verifyPathSafety(targetPath: string, rootDir: string = UPLOAD_STORAGE_DIR): boolean {
  if (!targetPath) return false;

  // Normalize backslashes to forward slashes so directory traversal sequences (..\..)
  // are properly evaluated on Linux/POSIX environments as well as Windows
  const normalizedTarget = targetPath.replace(/\\/g, '/');
  const normalizedRoot = rootDir.replace(/\\/g, '/');

  const resolvedRoot = path.resolve(normalizedRoot);
  const resolvedTarget = path.resolve(normalizedTarget);

  const rootWithSep = resolvedRoot.endsWith(path.sep) ? resolvedRoot : resolvedRoot + path.sep;
  return resolvedTarget.startsWith(rootWithSep) || resolvedTarget === resolvedRoot;
}

/**
 * Scans buffer for dangerous executable headers, scripts, or embedded web exploits
 */
export function inspectForDangerousContent(buffer: Buffer, declaredExt: string): { isDangerous: boolean; reason?: string } {
  if (buffer.length < 2) {
    return { isDangerous: true, reason: 'File payload is empty or too small' };
  }

  // 1. PE Windows Executable check (MZ header: 0x4D 0x5A)
  if (buffer[0] === 0x4D && buffer[1] === 0x5A) {
    return { isDangerous: true, reason: 'Security alert: Windows executable (PE/MZ) binary detected' };
  }

  // 2. Linux ELF Executable check (0x7F 0x45 0x4C 0x46)
  if (buffer.length >= 4 && buffer[0] === 0x7F && buffer[1] === 0x45 && buffer[2] === 0x4C && buffer[3] === 0x46) {
    return { isDangerous: true, reason: 'Security alert: Linux ELF executable binary detected' };
  }

  // 3. Mach-O Executable check
  if (buffer.length >= 4) {
    const magic32 = buffer.readUInt32BE(0);
    if (magic32 === 0xFEEDFACE || magic32 === 0xFEEDFACF || magic32 === 0xCAFEBABE) {
      return { isDangerous: true, reason: 'Security alert: Mach-O/Java executable binary detected' };
    }
  }

  // 4. Shell Script Check (Shebang #! /)
  if (buffer[0] === 0x23 && buffer[1] === 0x21) {
    return { isDangerous: true, reason: 'Security alert: Executable shell script (#!) detected' };
  }

  // 5. Inspect first 2048 bytes for script tags, PHP tags, or embedded web code
  const headSnippet = buffer.slice(0, Math.min(buffer.length, 2048)).toString('utf-8').toLowerCase();
  const dangerousSignatures = [
    '<?php',
    '<?=',
    '<script',
    '<iframe',
    '<object',
    '<embed',
    // eslint-disable-next-line no-script-url -- signature check for uploaded malicious files
    'javascript:',
    'eval(',
    'base64_decode(',
    'system(',
    'passthru(',
    'shell_exec('
  ];

  for (const sig of dangerousSignatures) {
    if (headSnippet.includes(sig)) {
      return { isDangerous: true, reason: `Security alert: Embedded executable script signature [${sig}] detected` };
    }
  }

  // Check declared extension
  const ext = declaredExt.toLowerCase();
  if (DANGEROUS_EXTENSIONS.has(ext)) {
    return { isDangerous: true, reason: `Security alert: Dangerous file extension [${ext}] is prohibited` };
  }

  return { isDangerous: false };
}

/**
 * Validates real file type from buffer magic bytes (file signature)
 */
export function detectMimeAndCategory(buffer: Buffer, declaredFilename: string): {
  isValid: boolean;
  category?: FileCategory;
  detectedMime?: string;
  matchedExt?: string;
  reason?: string;
} {
  const ext = path.extname(declaredFilename).toLowerCase();

  // 1. PDF Signature: %PDF- (0x25 0x50 0x44 0x46 0x2D)
  if (
    buffer.length >= 5 &&
    buffer[0] === 0x25 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x44 &&
    buffer[3] === 0x46 &&
    buffer[4] === 0x2D
  ) {
    if (ext !== '.pdf') {
      return { isValid: false, reason: 'MIME mismatch: PDF file signature does not match declared extension' };
    }
    return { isValid: true, category: 'PDF', detectedMime: 'application/pdf', matchedExt: '.pdf' };
  }

  // 2. PNG Signature: 0x89 0x50 0x4E 0x47 0x0D 0x0A 0x1A 0x0A
  if (
    buffer.length >= 8 &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4E &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0D &&
    buffer[5] === 0x0A &&
    buffer[6] === 0x1A &&
    buffer[7] === 0x0A
  ) {
    if (ext !== '.png') {
      return { isValid: false, reason: 'MIME mismatch: PNG signature does not match declared extension' };
    }
    return { isValid: true, category: 'IMAGE', detectedMime: 'image/png', matchedExt: '.png' };
  }

  // 3. JPEG Signature: 0xFF 0xD8 0xFF
  if (buffer.length >= 3 && buffer[0] === 0xFF && buffer[1] === 0xD8 && buffer[2] === 0xFF) {
    if (ext !== '.jpg' && ext !== '.jpeg') {
      return { isValid: false, reason: 'MIME mismatch: JPEG signature does not match declared extension' };
    }
    return { isValid: true, category: 'IMAGE', detectedMime: 'image/jpeg', matchedExt: ext };
  }

  // 4. WebP Signature: RIFF....WEBP (0x52 0x49 0x46 0x46 ... 0x57 0x45 0x42 0x50)
  if (
    buffer.length >= 12 &&
    buffer[0] === 0x52 && buffer[1] === 0x49 && buffer[2] === 0x46 && buffer[3] === 0x46 &&
    buffer[8] === 0x57 && buffer[9] === 0x45 && buffer[10] === 0x42 && buffer[11] === 0x50
  ) {
    if (ext !== '.webp') {
      return { isValid: false, reason: 'MIME mismatch: WebP signature does not match declared extension' };
    }
    return { isValid: true, category: 'IMAGE', detectedMime: 'image/webp', matchedExt: '.webp' };
  }

  // 5. MP4 / MOV Video Signature: ftyp box at offset 4..7
  if (buffer.length >= 12) {
    const ftyp = buffer.slice(4, 8).toString('ascii');
    if (ftyp === 'ftyp') {
      if (ext !== '.mp4' && ext !== '.mov' && ext !== '.m4v') {
        return { isValid: false, reason: 'MIME mismatch: MP4/MOV video signature does not match declared extension' };
      }
      return { isValid: true, category: 'VIDEO', detectedMime: 'video/mp4', matchedExt: ext };
    }
  }

  // 6. WebM Video Signature: 0x1A 0x45 0xDF 0xA3 (EBML)
  if (buffer.length >= 4 && buffer[0] === 0x1A && buffer[1] === 0x45 && buffer[2] === 0xDF && buffer[3] === 0xA3) {
    if (ext !== '.webm') {
      return { isValid: false, reason: 'MIME mismatch: WebM video signature does not match declared extension' };
    }
    return { isValid: true, category: 'VIDEO', detectedMime: 'video/webm', matchedExt: '.webm' };
  }

  // 7. ZIP-based Office OpenXML (.docx, .pptx, .xlsx): PK\x03\x04 (0x50 0x4B 0x03 0x04)
  if (buffer.length >= 4 && buffer[0] === 0x50 && buffer[1] === 0x4B && buffer[2] === 0x03 && buffer[3] === 0x04) {
    if (ext === '.docx') {
      return {
        isValid: true,
        category: 'DOCUMENT',
        detectedMime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        matchedExt: '.docx'
      };
    }
    if (ext === '.pptx') {
      return {
        isValid: true,
        category: 'DOCUMENT',
        detectedMime: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
        matchedExt: '.pptx'
      };
    }
    if (ext === '.xlsx') {
      return {
        isValid: true,
        category: 'DOCUMENT',
        detectedMime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        matchedExt: '.xlsx'
      };
    }
  }

  // 8. Plain text notes (.txt): must not contain binary nulls or executable markers
  if (ext === '.txt') {
    let isAscii = true;
    for (let i = 0; i < Math.min(buffer.length, 512); i++) {
      if (buffer[i] === 0x00) {
        isAscii = false;
        break;
      }
    }
    if (isAscii) {
      return { isValid: true, category: 'DOCUMENT', detectedMime: 'text/plain', matchedExt: '.txt' };
    }
  }

  return {
    isValid: false,
    reason: `Unsupported or corrupted file format. Declared extension '${ext}' does not match any allowed learning material signature (PDF, PNG, JPG, WebP, MP4, WebM, DOCX, TXT)`
  };
}

/**
 * Validates and saves an in-memory uploaded file buffer into the private storage directory
 */
export async function validateAndSaveFile(
  file: Express.Multer.File,
  contextSubdir: string = 'materials'
): Promise<{ success: boolean; data?: ValidatedFileResult; error?: string; statusCode?: number }> {
  const rawFilename = file.originalname || 'upload';
  const declaredExt = path.extname(rawFilename).toLowerCase();

  // 1. Check dangerous extensions
  if (DANGEROUS_EXTENSIONS.has(declaredExt)) {
    return {
      success: false,
      statusCode: 400,
      error: `Security violation: File extension '${declaredExt}' is prohibited.`
    };
  }

  // 2. Check for executable or script content
  const securityScan = inspectForDangerousContent(file.buffer, declaredExt);
  if (securityScan.isDangerous) {
    return {
      success: false,
      statusCode: 400,
      error: `Security rejection: ${securityScan.reason}`
    };
  }

  // 3. Inspect magic bytes for permitted MIME & category
  const mimeScan = detectMimeAndCategory(file.buffer, rawFilename);
  if (!mimeScan.isValid || !mimeScan.category) {
    return {
      success: false,
      statusCode: 400,
      error: mimeScan.reason || 'Invalid file content: Magic byte signature does not match allowed types.'
    };
  }

  // 4. Validate size limits by category
  const category = mimeScan.category;
  const maxAllowed = FILE_SIZE_LIMITS[category];
  if (file.buffer.length > maxAllowed) {
    const maxMb = Math.round(maxAllowed / (1024 * 1024));
    return {
      success: false,
      statusCode: 413,
      error: `File size (${(file.buffer.length / (1024 * 1024)).toFixed(1)} MB) exceeds the limit of ${maxMb} MB for ${category} files.`
    };
  }

  // 5. Generate secure random storage key and safe filename
  const sanitizedFilename = sanitizeFilename(rawFilename);
  const randomId = crypto.randomUUID();
  const timestamp = Date.now();
  const safeExt = mimeScan.matchedExt || declaredExt;
  const storageKey = `${randomId}-${timestamp}${safeExt}`;

  // Sanitize context subdirectory to avoid traversal
  const cleanSubdir = contextSubdir.replace(/[^a-zA-Z0-9_-]/g, '');
  const targetDir = path.join(UPLOAD_STORAGE_DIR, cleanSubdir);

  if (!verifyPathSafety(targetDir)) {
    return { success: false, statusCode: 400, error: 'Path traversal violation detected' };
  }

  if (!fs.existsSync(targetDir)) {
    fs.mkdirSync(targetDir, { recursive: true });
  }

  const relativeStoragePath = path.join(cleanSubdir, storageKey);
  const absoluteStoragePath = path.join(targetDir, storageKey);

  if (!verifyPathSafety(absoluteStoragePath)) {
    return { success: false, statusCode: 400, error: 'Path traversal violation detected' };
  }

  // 6. Write file buffer to private storage (Cloudflare R2 or local disk fallback)
  if (StorageService.isR2Configured()) {
    const uploadResult = await StorageService.uploadFile(
      file.buffer,
      rawFilename,
      mimeScan.detectedMime!
    );
    return {
      success: true,
      data: {
        category,
        detectedMime: mimeScan.detectedMime!,
        extension: safeExt,
        sanitizedFilename,
        storageKey: uploadResult.storageKey,
        relativeStoragePath: uploadResult.storageKey,
        absoluteStoragePath: uploadResult.storageKey,
      },
    };
  }

  await fs.promises.writeFile(absoluteStoragePath, file.buffer);

  return {
    success: true,
    data: {
      category,
      detectedMime: mimeScan.detectedMime!,
      extension: safeExt,
      sanitizedFilename,
      storageKey,
      relativeStoragePath,
      absoluteStoragePath
    }
  };
}

/**
 * Configured Multer instance with memoryStorage and global payload limits
 */
export const secureUpload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: FILE_SIZE_LIMITS.MAX_OVERALL,
    files: 1
  }
});
