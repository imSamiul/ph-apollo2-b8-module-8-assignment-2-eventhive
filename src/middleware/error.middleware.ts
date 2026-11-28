import type { NextFunction, Request, Response } from 'express';
import { ZodError } from 'zod';
import { sendResponse } from '../utils/sendResponse';

export function globalErrorHandler(
  err: any,
  req: Request,
  res: Response,
  next: NextFunction,
) {
  if (err.code === '23505') {
    console.warn(
      `[409] ${req.method} ${req.originalUrl}: ${err.detail || err.message}`,
    );
    return sendResponse(res, {
      statusCode: 409,
      success: false,
      message: 'Resource already exists (duplicate value)',
    });
  }
  if (err.code === '22P02') {
    console.warn(
      `[400] ${req.method} ${req.originalUrl}: ${err.detail || err.message}`,
    );
    return sendResponse(res, {
      statusCode: 400,
      success: false,
      message: 'Invalid ID format',
    });
  }

  if (err instanceof ZodError) {
    const errors = err.issues.map((issue) => ({
      field: issue.path.join('.') || 'body',
      message: issue.message,
    }));
    return sendResponse(res, {
      statusCode: 400,
      success: false,
      message: 'Validation failed',
      errors,
    });
  }
  if (err.name === 'JsonWebTokenError' || err.name === 'TokenExpiredError') {
    return sendResponse(res, {
      statusCode: 401,
      success: false,
      message: 'Invalid or expired token',
    });
  }

  const statusCode = err.statusCode || 500;

  if (statusCode >= 500) {
    console.error('Server Error:', err);
  } else {
    console.warn(
      `[${statusCode}] ${req.method} ${req.originalUrl}: ${err.message}`,
    );
  }
  return sendResponse(res, {
    statusCode,
    success: false,
    message:
      statusCode >= 500
        ? 'Internal Server Error'
        : err.message || 'Something went wrong',
  });
}
