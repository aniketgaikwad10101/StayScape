import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import type { NextFunction, Request, Response } from 'express';
import { SafeUser, UserRecord, UserRole } from './types.js';

const JWT_SECRET = process.env.JWT_SECRET?.trim() || crypto.randomBytes(32).toString('hex');
const RAZORPAY_SECRET_FALLBACK = crypto.randomBytes(32).toString('hex');

export function getRazorpayKeyId(): string {
  return process.env.RAZORPAY_KEY_ID?.trim() || 'rzp_test_stayscape_sandbox';
}

export function getRazorpayKeySecret(): string {
  return process.env.RAZORPAY_KEY_SECRET?.trim() || RAZORPAY_SECRET_FALLBACK;
}

export function getRazorpayWebhookSecret(): string {
  return process.env.RAZORPAY_WEBHOOK_SECRET?.trim() || getRazorpayKeySecret();
}

export function isLiveRazorpayConfigured(): boolean {
  return Boolean(process.env.RAZORPAY_KEY_ID?.trim() && process.env.RAZORPAY_KEY_SECRET?.trim());
}

export function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 10);
}

export function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export function signAuthToken(user: SafeUser): string {
  return jwt.sign(
    {
      sub: user.id,
      role: user.role,
      email: user.email,
      name: user.name,
    },
    JWT_SECRET,
    { expiresIn: '12h' }
  );
}

export function verifyAuthToken(token: string): {
  sub: string;
  role: UserRole;
  email: string;
  name: string;
} {
  return jwt.verify(token, JWT_SECRET) as {
    sub: string;
    role: UserRole;
    email: string;
    name: string;
  };
}

export function toSafeUser(user: UserRecord): SafeUser {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    phone: user.phone,
    department: user.department,
    isActive: user.isActive,
    guestId: user.guestId,
    lastLoginAt: user.lastLoginAt,
    createdAt: user.createdAt,
  };
}

export function createHmacSignature(payload: string, secret: string): string {
  return crypto.createHmac('sha256', secret).update(payload).digest('hex');
}

export function safeCompareHex(a: string, b: string): boolean {
  if (!a || !b || a.length !== b.length) return false;
  try {
    return crypto.timingSafeEqual(Buffer.from(a, 'utf8'), Buffer.from(b, 'utf8'));
  } catch {
    return false;
  }
}

export interface AuthedRequest extends Request {
  user?: SafeUser;
}

export function createAuthMiddleware(getUserById: (id: string) => Promise<UserRecord | null>) {
  return async function requireAuth(req: AuthedRequest, res: Response, next: NextFunction) {
    try {
      const authHeader = req.headers.authorization;
      if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return res.status(401).json({ message: 'Authentication required. Please sign in.' });
      }
      const token = authHeader.slice(7).trim();
      if (!token) {
        return res.status(401).json({ message: 'Missing bearer token.' });
      }
      const payload = verifyAuthToken(token);
      const user = await getUserById(payload.sub);
      if (!user) {
        return res.status(401).json({ message: 'Session is no longer valid.' });
      }
      if (!user.isActive) {
        return res.status(403).json({ message: 'Account has been deactivated. Contact an administrator.' });
      }
      req.user = toSafeUser(user);
      next();
    } catch {
      return res.status(401).json({ message: 'Invalid or expired session token.' });
    }
  };
}

export function requireRoles(...allowed: UserRole[]) {
  return (req: AuthedRequest, res: Response, next: NextFunction) => {
    if (!req.user) {
      return res.status(401).json({ message: 'Authentication required.' });
    }
    if (!allowed.includes(req.user.role)) {
      return res.status(403).json({
        message: 'You do not have permission to perform this action.',
      });
    }
    next();
  };
}
