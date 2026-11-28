import type { TErrorDetail } from '../types/sendResponse.types';

export class AppError extends Error {
  statusCode: number;
  errors?: TErrorDetail[];

  constructor(
    statusCode: number,
    message: string,
    errors?: TErrorDetail[],
  ) {
    super(message);
    this.statusCode = statusCode;
    if (errors !== undefined) {
      this.errors = errors;
    }
    // Exclude this constructor from the stack trace so logs point directly
    // to where `new AppError()` was thrown, rather than inside this class.
    Error.captureStackTrace(this, this.constructor);
  }
}
