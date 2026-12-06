import { NextFunction, Response } from 'express';
import jwt from 'jsonwebtoken';
import argon2 from 'argon2';
import { env } from '../config/env';
import { AuthenticatedRequest, AuthUser, BackendRole } from '../types/api';

export async function hashPassword(password: string): Promise<string> {
  return argon2.hash(password);
}

export async function verifyPassword(hash: string, password: string): Promise<boolean> {
  return argon2.verify(hash, password);
}

export function signAuthToken(user: AuthUser): string {
  return jwt.sign(
    {
      sub: user.id,
      email: user.email,
      fullName: user.fullName,
      role: user.role,
      facilityId: user.facilityId,
    },
    env.JWT_SECRET,
    { expiresIn: env.JWT_EXPIRES_IN as jwt.SignOptions['expiresIn'] }
  );
}

export function requireAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required' });
    return;
  }

  const token = header.slice(7);
  try {
    const decoded = jwt.verify(token, env.JWT_SECRET) as jwt.JwtPayload;
    req.user = {
      id: String(decoded.sub),
      email: String(decoded.email),
      fullName: String(decoded.fullName),
      role: decoded.role as BackendRole,
      facilityId: decoded.facilityId ? String(decoded.facilityId) : null,
    };
    next();
  } catch {
    res.status(401).json({ error: 'Invalid or expired session token' });
  }
}

export function requireRole(...allowedRoles: BackendRole[]) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ error: 'Authentication required' });
      return;
    }
    if (!allowedRoles.includes(req.user.role)) {
      res.status(403).json({
        error: `Forbidden: role ${req.user.role} lacks required permission`,
      });
      return;
    }
    next();
  };
}

/**
 * CRITICAL SECURITY RULE:
 * Never trust a facilityId sent by the frontend for non-Network-Admin users.
 * Derive facility scope strictly from the verified server-side JWT identity.
 */
export function resolveScopedFacilityId(
  user: AuthUser,
  requestedFacilityId?: string | null
): { allowed: boolean; facilityId: string | null } {
  if (user.role === 'NETWORK_ADMIN') {
    return {
      allowed: true,
      facilityId: requestedFacilityId && requestedFacilityId !== 'ALL' ? requestedFacilityId : null,
    };
  }
  if (!user.facilityId) {
    return { allowed: false, facilityId: null };
  }
  if (
    requestedFacilityId &&
    requestedFacilityId !== 'ALL' &&
    requestedFacilityId !== user.facilityId
  ) {
    return { allowed: false, facilityId: user.facilityId };
  }
  return { allowed: true, facilityId: user.facilityId };
}
