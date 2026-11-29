import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { AppError } from '../errors/AppError';
import { verifyToken } from '../utils/jwt';

export async function authMiddleware(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const authHeader = req.headers.authorization?.trim();
    if (!authHeader) {
      return next(new AppError(401, 'Authentication required: Missing token'));
    }

    const token = authHeader.toLowerCase().startsWith('bearer ')
      ? authHeader.slice(7).trim()
      : authHeader;

    if (!token) {
      return next(new AppError(401, 'Authentication required: Missing token'));
    }
    const decoded = verifyToken(token);

    req.user = {
      id: decoded.id,
      role: decoded.role,
    };
    next();
  } catch (error) {
    if (error instanceof jwt.TokenExpiredError) {
      return next(new AppError(401, 'Session expired. Please log in again.'));
    } else if (error instanceof jwt.JsonWebTokenError) {
      return next(new AppError(401, 'Invalid authentication token'));
    }
    next(error);
  }
}
