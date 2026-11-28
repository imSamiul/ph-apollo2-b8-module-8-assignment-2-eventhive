import bcrypt from 'bcrypt';
import { AppError } from '../../errors/AppError';
import type {
  TCreateUserInput,
  TLoginUserResponse,
  TUserResponse,
  TUserRole,
} from '../../types/user.types';
import { generateToken } from '../../utils/jwt';
import { userRepository } from '../users/user.repository';

async function createUserInDB(user: TCreateUserInput): Promise<TUserResponse> {
  const hashedPassword = await bcrypt.hash(user.password, 10);
  const role: TUserRole = user.role ?? 'attendee';

  return userRepository.createUser({
    name: user.name,
    email: user.email,
    password: hashedPassword,
    role,
  });
}

async function loginUserInDB({
  email,
  password,
}: {
  email: string;
  password: string;
}): Promise<{ user: TLoginUserResponse; token: string }> {
  const user = await userRepository.findByEmail(email);

  if (!user) {
    throw new AppError(401, 'Invalid email or password');
  }
  const isPasswordValid = await bcrypt.compare(password, user.password);

  if (!isPasswordValid) {
    throw new AppError(401, 'Invalid email or password');
  }

  const token = generateToken({ id: user.id, role: user.role });

  return {
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
    },
    token,
  };
}

export const authService = {
  createUserInDB,
  loginUserInDB,
};
