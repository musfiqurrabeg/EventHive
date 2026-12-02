import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { env } from "../../config/env";
import { AppError } from "../../utils/AppError";
import { LoginInput, SignupInput } from "./auth.validation";
import { User, createUser, findUserByEmail } from "./auth.repository";

const SALT_ROUNDS = 10; // the spec allows 8 to 12

export async function signup(input: SignupInput): Promise<User> {
  const existing = await findUserByEmail(input.email);
  if (existing) {
    throw new AppError(409, "Email is already registered");
  }

  const passwordHash = await bcrypt.hash(input.password, SALT_ROUNDS);

  return createUser({
    name: input.name,
    email: input.email,
    passwordHash,
    role: input.role,
  });
}

export async function login(input: LoginInput) {
  const user = await findUserByEmail(input.email);
  const passwordMatches =
    user !== undefined &&
    (await bcrypt.compare(input.password, user.password));

  // Same message for a wrong email and a wrong password (spec requirement).
  if (!user || !passwordMatches) {
    throw new AppError(401, "Invalid email or password");
  }

  const token = jwt.sign({ id: user.id, role: user.role }, env.jwtSecret, {
    expiresIn: env.jwtExpiresIn as jwt.SignOptions["expiresIn"],
  });

  return {
    token,
    user: { id: user.id, name: user.name, email: user.email, role: user.role },
  };
}
