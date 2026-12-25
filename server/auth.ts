import crypto from 'crypto';
import type { Request, Response, NextFunction } from 'express';

const SESSION_TTL_MS = 1000 * 60 * 60 * 8; // 8 hours
const MEMBER_SESSION_TTL_MS = 1000 * 60 * 60 * 12; // 12 hours

interface SessionEntry {
  token: string;
  role: 'admin' | 'member';
  label: string;
  expiresAt: number;
}

const sessions = new Map<string, SessionEntry>();

// Simple sliding-window rate limiter per key
const rateBuckets = new Map<string, { count: number; resetAt: number }>();

export function checkRateLimit(key: string, maxRequests: number, windowMs: number): boolean {
  const now = Date.now();
  const bucket = rateBuckets.get(key);
  if (!bucket || bucket.resetAt <= now) {
    rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (bucket.count >= maxRequests) {
    return false;
  }
  bucket.count += 1;
  return true;
}

export function hashSecret(plain: string): { salt: string; hash: string } {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(plain, salt, 64).toString('hex');
  return { salt, hash };
}

export function verifySecret(plain: string, salt: string, expectedHash: string): boolean {
  if (!plain || !salt || !expectedHash) return false;
  const computed = crypto.scryptSync(plain, salt, 64);
  const expected = Buffer.from(expectedHash, 'hex');
  if (computed.length !== expected.length) return false;
  return crypto.timingSafeEqual(computed, expected);
}

export function verifyEnvPasscode(plain: string, envPasscode: string): boolean {
  if (!plain || !envPasscode) return false;
  const a = crypto.createHash('sha256').update(plain).digest();
  const b = crypto.createHash('sha256').update(envPasscode).digest();
  return crypto.timingSafeEqual(a, b);
}

export function createSession(role: 'admin' | 'member', label: string): string {
  const token = crypto.randomBytes(32).toString('base64url');
  const ttl = role === 'admin' ? SESSION_TTL_MS : MEMBER_SESSION_TTL_MS;
  sessions.set(token, {
    token,
    role,
    label,
    expiresAt: Date.now() + ttl,
  });
  return token;
}

export function getSession(token: string | undefined): SessionEntry | null {
  if (!token) return null;
  const entry = sessions.get(token);
  if (!entry) return null;
  if (entry.expiresAt <= Date.now()) {
    sessions.delete(token);
    return null;
  }
  return entry;
}

export function revokeSession(token: string | undefined): void {
  if (token) {
    sessions.delete(token);
  }
}

export function extractBearerToken(req: Request): string | undefined {
  const auth = req.headers.authorization;
  if (!auth || !auth.startsWith('Bearer ')) return undefined;
  return auth.slice(7).trim() || undefined;
}

export interface AuthedRequest extends Request {
  session?: SessionEntry;
}

export function requireAdmin(req: AuthedRequest, res: Response, next: NextFunction): void {
  const token = extractBearerToken(req);
  const session = getSession(token);
  if (!session || session.role !== 'admin') {
    res.status(401).json({ error: 'Administrator authentication required' });
    return;
  }
  req.session = session;
  next();
}
