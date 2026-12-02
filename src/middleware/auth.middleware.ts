import { RequestHandler } from "express";
import jwt from "jsonwebtoken";
import { env } from "../config/env";
import { AppError } from "../utils/AppError";

type AuthUser = Express.Request["user"];
type Role = AuthUser["role"];

// Accepts both "Authorization: Bearer <token>" and "Authorization: <token>".
function extractToken(header: string | undefined): string | null {
  if (!header) return null;

  const parts = header.trim().split(/\s+/);
  if (parts.length === 1) return parts[0];
  if (parts.length === 2 && parts[0].toLowerCase() === "bearer") return parts[1];
  return null;
}

// Makes sure the decoded payload really looks like { id, role }.
function isAuthUser(payload: unknown): payload is AuthUser {
  if (typeof payload !== "object" || payload === null) return false;

  const { id, role } = payload as Record<string, unknown>;
  return (
    Number.isInteger(id) && (role === "attendee" || role === "organizer")
  );
}

// Checks the token (401 if anything is wrong) and sets req.user.
export const authenticate: RequestHandler = (req, _res, next) => {
  const token = extractToken(req.headers.authorization);
  if (!token) {
    throw new AppError(401, "Authentication token is missing or malformed");
  }

  let payload: string | jwt.JwtPayload;
  try {
    payload = jwt.verify(token, env.jwtSecret, { algorithms: ["HS256"] });
  } catch (error) {
    throw new AppError(
      401,
      error instanceof jwt.TokenExpiredError
        ? "Token has expired"
        : "Invalid token",
    );
  }

  if (!isAuthUser(payload)) {
    throw new AppError(401, "Invalid token");
  }

  req.user = { id: payload.id, role: payload.role };
  next();
};

// Allows only the given roles or otherwise 403. Use after 'authenticate'.
export const authorize =
  (...allowedRoles: Role[]): RequestHandler =>
  (req, _res, next) => {
    if (!allowedRoles.includes(req.user.role)) {
      throw new AppError(
        403,
        "You do not have permission to perform this action",
      );
    }
    next();
  };
