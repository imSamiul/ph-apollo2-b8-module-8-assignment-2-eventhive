import { z } from 'zod';
import { USER_ROLES } from '../../types/user.types';

const emailSchema = z
  .string({ error: 'Email is required' })
  .trim()
  .toLowerCase()
  .pipe(z.email('Invalid email format'));

export const signupSchema = z.object({
  name: z
    .string({ error: 'Name is required' })
    .trim()
    .min(1, 'Name cannot be empty')
    .max(255, 'Name is too long'),
  email: emailSchema,
  password: z
    .string({ error: 'Password is required' })
    .min(6, 'Password must be at least 6 characters'),
  role: z
    .enum(USER_ROLES, {
      error: "Role must be either 'attendee' or 'organizer'",
    })
    .default('attendee'),
});

export const loginSchema = z.object({
  email: emailSchema,
  password: z
    .string({ error: 'Password is required' })
    .min(1, 'Password is required'),
});
