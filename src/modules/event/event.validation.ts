import { z } from "zod";

const isoDate = z.union(
  [z.iso.datetime({ offset: true, local: true }), z.iso.date()],
  {
    error: (issue) =>
      issue.input === undefined ? "Required" : "Must be a valid ISO 8601 date",
  },
);

export const createEventSchema = z.object({
  title: z.string().trim().min(1).max(255),
  description: z.string().trim().min(1),
  category: z.string().trim().min(1).max(100),
  date: isoDate,
  location: z.string().trim().min(1).max(255),
  total_seats: z.number().int().min(1).max(2_147_483_647),
  price: z
    .number()
    .min(0)
    .max(99_999_999.99)
    .multipleOf(0.01, { error: "Must have at most 2 decimal places" }),
});

// Same fields, all optional, but at least one must be sent.
export const updateEventSchema = createEventSchema
  .partial()
  .refine((data) => Object.keys(data).length > 0, {
    error: "At least one field is required",
  });

export const idParamSchema = z.object({
  id: z.string().regex(/^[1-9]\d{0,8}$/, "Must be a positive integer"),
});

export const searchQuerySchema = z.object({
  search: z.string().max(255).optional(),
});

export type CreateEventInput = z.infer<typeof createEventSchema>;
export type UpdateEventInput = z.infer<typeof updateEventSchema>;
