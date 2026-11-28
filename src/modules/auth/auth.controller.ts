import type { Request, Response } from 'express';
import { sendResponse } from '../../utils/sendResponse';
import { authService } from './auth.service';

async function signup(req: Request, res: Response) {
  const user = await authService.createUserInDB(req.body);
  return sendResponse(res, {
    statusCode: 201,
    success: true,
    message: 'User registered successfully',
    data: user,
  });
}

async function login(req: Request, res: Response) {
  const { user, token } = await authService.loginUserInDB(req.body);
  return sendResponse(res, {
    statusCode: 200,
    success: true,
    message: 'Login successful',
    data: { user, token },
  });
}

export const authController = {
  signup,
  login,
};
