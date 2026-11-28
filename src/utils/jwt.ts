import jwt, { type SignOptions } from 'jsonwebtoken';
import config from '../config';

export interface JwtPayload {
  id: number;
  role: string;
}

function getJwtSecret(secret: string | undefined): string {
  if (!secret) {
    throw new Error('JWT secret is not defined in the environment variables.');
  }
  return secret;
}

const jwtSecret = getJwtSecret(config.jwtSecret);

type ExpiresIn = NonNullable<SignOptions['expiresIn']>;

function createToken(
  payload: object,
  secret: string,
  expiresIn: ExpiresIn,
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
    throw new Error('Invalid token payload');
  }
  return decode as JwtPayload;
}

export function generateToken(payload: JwtPayload): string {
  return createToken(payload, jwtSecret, config.jwtExpiration as ExpiresIn);
}

export function verifyToken(token: string): JwtPayload {
  const decoded = decodeToken(token, jwtSecret);
  if (!decoded.id || !decoded.role) {
    throw new Error('Invalid token payload');
  }
  return decoded;
}
