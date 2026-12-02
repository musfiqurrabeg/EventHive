import { pool } from "../../config/db";

export type Role = "attendee" | "organizer";

// A user as we send it to clients (never includes the password).
export interface User {
  id: number;
  name: string;
  email: string;
  role: Role;
  created_at: Date;
  updated_at: Date;
}

// Used only for login, where we need the hash to compare passwords.
export interface UserWithPassword {
  id: number;
  name: string;
  email: string;
  password: string;
  role: Role;
}

export interface NewUser {
  name: string;
  email: string;
  passwordHash: string;
  role: Role;
}

export async function createUser(user: NewUser): Promise<User> {
  const result = await pool.query<User>(
    `INSERT INTO users (name, email, password, role)
     VALUES ($1, $2, $3, $4)
     RETURNING id, name, email, role, created_at, updated_at`,
    [user.name, user.email, user.passwordHash, user.role],
  );
  return result.rows[0];
}

export async function findUserByEmail(
  email: string,
): Promise<UserWithPassword | undefined> {
  const result = await pool.query<UserWithPassword>(
    `SELECT id, name, email, password, role
     FROM users
     WHERE email = $1`,
    [email],
  );
  return result.rows[0];
}
