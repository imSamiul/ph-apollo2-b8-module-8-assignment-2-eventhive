import type { NextFunction, Request, Response } from 'express';
import { AppError } from '../errors/AppError';
import type { TUserRole } from '../types/user.types';

export function authorizeMiddleware(...allowedRoles: TUserRole[]) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.user) {
      return next(
        new AppError(401, 'Authentication required: User not logged in'),
      );
    }

    if (allowedRoles.includes(req.user.role)) {
      return next();
    }
    return next(
      new AppError(403, "You don't have permission to perform this action"),
    );
  };
}
