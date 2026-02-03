import type { Request, Response, NextFunction } from 'express';
import { extractBearerToken, verifySessionToken } from '../utils/auth';

export interface AuthenticatedRequest extends Request {
  user?: {
    userId: string;
    userName?: string;
    role: 'user' | 'admin' | 'screen';
    token: string;
  };
}

function getTokenFromRequest(req: Request): string | null {
  const bearer = extractBearerToken(req.headers.authorization);
  if (bearer) return bearer;
  const headerToken = req.headers['x-session-token'];
  if (typeof headerToken === 'string' && headerToken.trim()) {
    return headerToken.trim();
  }
  return null;
}

export async function requireAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  const token = getTokenFromRequest(req);
  if (!token) {
    res.status(401).json({ success: false, error: 'UNAUTHORIZED', message: 'Missing session token' });
    return;
  }

  const user = await verifySessionToken(token);
  if (!user) {
    res.status(401).json({ success: false, error: 'UNAUTHORIZED', message: 'Invalid session token' });
    return;
  }

  req.user = user;
  next();
}

export async function requireAdmin(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  const token = getTokenFromRequest(req);
  if (!token) {
    res.status(401).json({ success: false, error: 'UNAUTHORIZED', message: 'Missing session token' });
    return;
  }

  const user = await verifySessionToken(token);
  if (!user || user.role !== 'admin') {
    res.status(403).json({ success: false, error: 'FORBIDDEN', message: 'Admin access required' });
    return;
  }

  req.user = user;
  next();
}

