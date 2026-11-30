import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { AppError } from '../utils/AppError';
import { JwtPayloadUser, UserRole } from '../types/express';

const extractToken = (authHeader: string | undefined): string | null => {
    if (!authHeader) {
      return null;
    }
  
    const trimmed = authHeader.trim();
    if (!trimmed) {
      return null;
    }
  
    const parts = trimmed.split(/\s+/);
    const [first, second] = parts;
  
    if (parts.length === 2 && first?.toLowerCase() === 'bearer') {
      return second ?? null;
    }
  
    if (parts.length === 1) {
      return first ?? null;
    }
  
    return null;
  };

export const authenticate = (
  req: Request,
  _res: Response,
  next: NextFunction
): void => {
  try {
    const token = extractToken(req.headers.authorization);

    if (!token) {
      throw new AppError(401, 'Unauthorized: Missing authentication token');
    }

    const secret = process.env.JWT_SECRET;
    if (!secret) {
      throw new Error('JWT_SECRET environment variable is not configured');
    }

    const decoded = jwt.verify(token, secret) as jwt.JwtPayload & {
      id?: unknown;
      role?: unknown;
    };

    if (
      typeof decoded !== 'object' ||
      decoded === null ||
      typeof decoded.id !== 'number' ||
      (decoded.role !== 'attendee' && decoded.role !== 'organizer')
    ) {
      throw new AppError(401, 'Unauthorized: Invalid token payload');
    }

    const user: JwtPayloadUser = {
      id: decoded.id,
      role: decoded.role,
    };

    req.user = user;
    next();
  } catch (error) {
    if (error instanceof AppError) {
      next(error);
      return;
    }

    if (
      error instanceof jwt.JsonWebTokenError ||
      error instanceof jwt.TokenExpiredError ||
      error instanceof jwt.NotBeforeError
    ) {
      next(new AppError(401, 'Unauthorized: Invalid or expired token'));
      return;
    }

    next(error);
  }
};

export const authorizeRoles = (...allowedRoles: UserRole[]) => {
  return (req: Request, _res: Response, next: NextFunction): void => {
    try {
      if (!req.user) {
        throw new AppError(401, 'Unauthorized');
      }

      if (!allowedRoles.includes(req.user.role)) {
        throw new AppError(403, 'Forbidden: Insufficient permissions');
      }

      next();
    } catch (error) {
      next(error);
    }
  };
};