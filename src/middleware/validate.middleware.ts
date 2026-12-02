import { RequestHandler } from "express";
import { z } from "zod";
import { AppError, ErrorDetail } from "../utils/AppError";

interface ValidationSchemas {
  body?: z.ZodType;
  params?: z.ZodType;
  query?: z.ZodType;
}

// Turns Zod's technical messages into short, readable ones.
// Returning undefined keeps Zod's default (or the schema's own) message.
function friendlyMessage(issue: z.core.$ZodRawIssue): string | undefined {
  switch (issue.code) {
    case "invalid_type":
      return issue.input === undefined
        ? "Required"
        : `Must be of type ${issue.expected}`;
    case "too_small":
      if (issue.origin === "string") {
        return issue.minimum === 1
          ? "Cannot be empty"
          : `Must be at least ${issue.minimum} characters`;
      }
      return `Must be at least ${issue.minimum}`;
    case "too_big":
      return issue.origin === "string"
        ? `Must be at most ${issue.maximum} characters`
        : `Must be at most ${issue.maximum}`;
    default:
      return undefined;
  }
}

function toErrorDetail(issue: z.core.$ZodIssue): ErrorDetail {
  return {
    field: issue.path.map(String).join(".") || "body",
    message: issue.message,
  };
}

// Runs one schema. Returns the parsed data, or collects its errors.
function runSchema(
  schema: z.ZodType,
  data: unknown,
  errors: ErrorDetail[],
): unknown {
  const result = schema.safeParse(data, { error: friendlyMessage });
  if (result.success) return result.data;
  errors.push(...result.error.issues.map(toErrorDetail));
  return undefined;
}

/**
 * Validates req.params, req.query and req.body against Zod schemas.
 * On failure it responds 400 "Validation Error" with an errors[] list.
 *
 * Only req.body is replaced with the cleaned data. In Express 5 req.query is
 * read-only, so params and query are checked but left as they are.
 */
export const validate =
  (schemas: ValidationSchemas): RequestHandler =>
  (req, _res, next) => {
    const errors: ErrorDetail[] = [];

    if (schemas.params) runSchema(schemas.params, req.params, errors);
    if (schemas.query) runSchema(schemas.query, req.query, errors);

    let cleanBody: unknown;
    if (schemas.body) {
      cleanBody = runSchema(schemas.body, req.body ?? {}, errors);
    }

    if (errors.length > 0) {
      next(new AppError(400, "Validation Error", errors));
      return;
    }

    if (schemas.body) req.body = cleanBody;
    next();
  };
