import type { SignOptions } from 'jsonwebtoken';
import type { TUserRole } from './user.types';

export type TExpiresIn = NonNullable<SignOptions['expiresIn']>;
export type JwtPayload = {
  id: number;
  role: TUserRole;
};
