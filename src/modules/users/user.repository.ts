import { pool } from '../../db';
import type {
  TCreateUserInput,
  TUserRecord,
  TUserResponse,
} from '../../types/user.types';

async function createUser(data: TCreateUserInput): Promise<TUserResponse> {
  const result = await pool.query<TUserResponse>(
    `INSERT INTO users (name, email, password, role)
     VALUES ($1, $2, $3, $4)
     RETURNING id, name, email, role, created_at, updated_at`,
    [data.name, data.email, data.password, data.role ?? 'attendee'],
  );
  return result.rows[0]!;
}

async function findByEmail(email: string): Promise<TUserRecord | undefined> {
  const result = await pool.query<TUserRecord>(
    `SELECT id, name, email, password, role, created_at, updated_at
     FROM users
     WHERE email = $1`,
    [email],
  );
  return result.rows[0];
}

export const userRepository = {
  createUser,
  findByEmail,
};
