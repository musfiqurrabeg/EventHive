import { ErrorRequestHandler, RequestHandler } from "express";
import { AppError, ErrorDetail } from "../utils/AppError";

interface HttpError {
  statusCode: number;
  message: string;
  errors?: ErrorDetail[];
}

// Known PostgreSQL error codes -> the HTTP response we want to send.
const PG_ERROR_MAP: Record<string, HttpError> = {
  "23505": { statusCode: 409, message: "Resource already exists" },
  "23503": { statusCode: 400, message: "Referenced resource does not exist" },
  "23514": { statusCode: 400, message: "Value violates a database constraint" },
  "22003": { statusCode: 400, message: "Numeric value is out of range" },
  "22P02": { statusCode: 400, message: "Invalid input value" },
};

function toHttpError(error: unknown): HttpError {
  // Errors
  if (error instanceof AppError) {
    return {
      statusCode: error.statusCode,
      message: error.message,
      errors: error.errors,
    };
  }

  if (typeof error === "object" && error !== null) {
    const { type, code, constraint } = error as Record<string, unknown>;

    // Malformed JSON sent by the client (thrown by express.json()).
    if (type === "entity.parse.failed") {
      return { statusCode: 400, message: "Malformed JSON in request body" };
    }

    // Database errors (never expose the raw message or SQL).
    if (typeof code === "string") {
      if (code === "23505" && constraint === "users_email_key") {
        return { statusCode: 409, message: "Email is already registered" };
      }
      const mapped = PG_ERROR_MAP[code];
      if (mapped) return mapped;
    }
  }

  // Anything else is an unexpected bug.
  return { statusCode: 500, message: "Internal Server Error" };
}

// Runs when no route matched the request.
export const notFoundHandler: RequestHandler = (_req, _res, next) => {
  next(new AppError(404, "Route not found"));
};

// Express recognises an error handler by its 4 parameters. Keep all four.
export const errorHandler: ErrorRequestHandler = (error, _req, res, next) => {
  if (res.headersSent) {
    next(error);
    return;
  }

  const { statusCode, message, errors } = toHttpError(error);

  if (statusCode >= 500) {
    // full details go to the server log only
    console.error(error);
  }

  res.status(statusCode).json({
    success: false,
    message,
    ...(errors && { errors }),
  });
};
