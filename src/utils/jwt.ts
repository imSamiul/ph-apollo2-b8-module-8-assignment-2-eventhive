import jwt, { type SignOptions } from 'jsonwebtoken';
import config from '../config';
import { AppError } from '../errors/AppError';
import type { JwtPayload, TExpiresIn } from '../types/jwt.types';

function getJwtSecret(
  secret: string | undefined,
  expiration: string | undefined,
): { jwtSecret: string; jwtExpiration: TExpiresIn } {
  if (!secret) {
    throw new Error('JWT secret is not defined in the environment variables.');
  }
  if (!expiration) {
    throw new Error(
      'JWT expiration is not defined in the environment variables.',
    );
  }
  return {
    jwtSecret: secret,
    jwtExpiration: expiration as TExpiresIn,
  };
}

const { jwtSecret, jwtExpiration } = getJwtSecret(
  config.jwtSecret,
  config.jwtExpiration,
);

function createToken(
  payload: object,
  secret: string,
  expiresIn: TExpiresIn,
): string {
  const options: SignOptions = {
    expiresIn,
    algorithm: 'HS256',
  };
  return jwt.sign(payload, secret, options);
}

function decodeToken(token: string, secret: string): JwtPayload {
  const decode = jwt.verify(token, secret, {
    algorithms: ['HS256'],
  });
  if (typeof decode === 'string') {
    throw new AppError(401, 'Invalid token payload');
  }
  return decode as JwtPayload;
}

export function generateToken(payload: JwtPayload): string {
  return createToken(payload, jwtSecret, jwtExpiration);
}

export function verifyToken(token: string): JwtPayload {
  const decoded = decodeToken(token, jwtSecret);
  if (!decoded.id || !decoded.role) {
    throw new AppError(401, 'Invalid token payload');
  }
  return decoded;
}
