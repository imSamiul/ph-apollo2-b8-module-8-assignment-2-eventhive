import type { SignOptions } from 'jsonwebtoken';

export type ExpiresIn = NonNullable<SignOptions['expiresIn']>;
export type JwtPayload = {
  id: number;
  role: string;
};
