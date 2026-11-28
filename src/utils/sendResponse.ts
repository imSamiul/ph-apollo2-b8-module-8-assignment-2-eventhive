import type { Response } from 'express';
import type {
  TApiResponse,
  TErrorDetail,
  TMeta,
} from '../types/sendResponse.types';

export function sendResponse<T>(res: Response, payload: TApiResponse<T>) {
  const responseBody: {
    success: boolean;
    message: string;
    data?: T;
    meta?: TMeta;
    errors?: TErrorDetail[];
  } = {
    success: payload.success,
    message: payload.message,
  };
  if (payload.data !== undefined) {
    responseBody.data = payload.data;
  }
  if (payload.meta !== undefined) {
    responseBody.meta = payload.meta;
  }
  if (payload.errors !== undefined) {
    responseBody.errors = payload.errors;
  }
  return res.status(payload.statusCode).json(responseBody);
}
