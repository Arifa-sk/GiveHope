import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const EPHEMERAL_FALLBACK_SECRET = crypto.randomBytes(32).toString('hex');

function getSessionSecret(): string {
  return process.env.SESSION_SECRET || EPHEMERAL_FALLBACK_SECRET;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, originalHex] = parts;
  if (!salt || !originalHex) return false;
  const derivedBuffer = crypto.scryptSync(password, salt, 64);
  const originalBuffer = Buffer.from(originalHex, 'hex');
  if (derivedBuffer.length !== originalBuffer.length) return false;
  return crypto.timingSafeEqual(derivedBuffer, originalBuffer);
}

export interface SessionPayload {
  userId: number;
  role: 'donor' | 'volunteer' | 'organizer' | 'admin';
  email: string;
  exp: number;
}

export function signSessionToken(payload: Omit<SessionPayload, 'exp'>): string {
  const fullPayload: SessionPayload = {
    ...payload,
    exp: Date.now() + 1000 * 60 * 60 * 24 * 7, // 7 days
  };
  const encoded = Buffer.from(JSON.stringify(fullPayload)).toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifySessionToken(token: string): SessionPayload | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 2) return null;
    const [encoded, sig] = parts;
    if (!encoded || !sig) return null;
    const expectedSig = crypto
      .createHmac('sha256', getSessionSecret())
      .update(encoded)
      .digest('base64url');
    const sigBuf = Buffer.from(sig);
    const expBuf = Buffer.from(expectedSig);
    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
      return null;
    }
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as SessionPayload;
    if (!parsed || typeof parsed.userId !== 'number' || parsed.exp < Date.now()) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function signReceiptAccessToken(donationId: number): string {
  const payload = `${donationId}:${Date.now() + 1000 * 60 * 60 * 24}`;
  const encoded = Buffer.from(payload).toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(`receipt:${encoded}`)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifyReceiptAccessToken(token: string, donationId: number): boolean {
  try {
    const [encoded, sig] = token.split('.');
    if (!encoded || !sig) return false;
    const expectedSig = crypto
      .createHmac('sha256', getSessionSecret())
      .update(`receipt:${encoded}`)
      .digest('base64url');
    const sigBuf = Buffer.from(sig);
    const expBuf = Buffer.from(expectedSig);
    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
      return false;
    }
    const decoded = Buffer.from(encoded, 'base64url').toString('utf8');
    const [idStr, expStr] = decoded.split(':');
    return Number(idStr) === donationId && Number(expStr) > Date.now();
  } catch {
    return false;
  }
}

export function signSandboxOrderToken(orderId: string, amount: number): string {
  return crypto
    .createHmac('sha256', getSessionSecret())
    .update(`sandbox_order:${orderId}:${amount}`)
    .digest('hex');
}

export function verifySandboxOrderToken(orderId: string, amount: number, token: string): boolean {
  const expected = signSandboxOrderToken(orderId, amount);
  const a = Buffer.from(expected);
  const b = Buffer.from(token || '');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export function verifyRazorpaySignature(orderId: string, paymentId: string, signature: string, secret: string): boolean {
  const expected = crypto
    .createHmac('sha256', secret)
    .update(`${orderId}|${paymentId}`)
    .digest('hex');
  const a = Buffer.from(expected);
  const b = Buffer.from(signature || '');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export const UPLOADS_DIR = path.resolve(process.cwd(), 'uploads');

const ALLOWED_MIME_EXTENSIONS: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/jpg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'application/pdf': '.pdf',
};

export function ensureUploadsDir(): void {
  if (!fs.existsSync(UPLOADS_DIR)) {
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  }
}

export function saveBase64Upload(
  dataUrl: string,
  originalName: string,
  allowedTypes: string[] = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf']
): { fileName: string; fileUrl: string; mimeType: string } {
  ensureUploadsDir();
  const match = dataUrl.match(/^data:([a-zA-Z0-9/+.-]+);base64,([A-Za-z0-9+/=]+)$/);
  if (!match) {
    throw new Error(`Invalid file format for "${originalName}".`);
  }
  const mimeType = match[1].toLowerCase();
  const base64Data = match[2];
  if (!allowedTypes.includes(mimeType) || !ALLOWED_MIME_EXTENSIONS[mimeType]) {
    throw new Error(`Unsupported file type (${mimeType}) for "${originalName}".`);
  }
  const buffer = Buffer.from(base64Data, 'base64');
  if (buffer.length === 0 || buffer.length > 5 * 1024 * 1024) {
    throw new Error(`File "${originalName}" must be under 5 MB.`);
  }
  const ext = ALLOWED_MIME_EXTENSIONS[mimeType];
  const safeId = crypto.randomUUID();
  const fileName = `${safeId}${ext}`;
  const resolved = path.resolve(UPLOADS_DIR, fileName);
  if (!resolved.startsWith(UPLOADS_DIR + path.sep)) {
    throw new Error('Invalid upload destination path.');
  }
  fs.writeFileSync(resolved, buffer);
  return {
    fileName,
    fileUrl: `/api/uploads/${fileName}`,
    mimeType,
  };
}

export function resolveSafeUploadPath(filename: string): string | null {
  if (!/^[a-zA-Z0-9._-]+$/.test(filename)) {
    return null;
  }
  const resolved = path.resolve(UPLOADS_DIR, filename);
  if (!resolved.startsWith(UPLOADS_DIR + path.sep)) {
    return null;
  }
  if (!fs.existsSync(resolved)) {
    return null;
  }
  return resolved;
}
