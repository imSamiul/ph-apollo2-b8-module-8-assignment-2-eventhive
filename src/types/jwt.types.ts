import type { SignOptions } from 'jsonwebtoken';

export type TExpiresIn = NonNullable<SignOptions['expiresIn']>;
export type JwtPayload = {
  id: number;
  role: string;
};
