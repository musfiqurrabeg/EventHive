import { z } from "zod";

const positiveInt = z.number().int().min(1).max(2_147_483_647);

export const createBookingSchema = z.object({
  event_id: positiveInt,
  tickets_booked: positiveInt,
});

export const bookingIdParamSchema = z.object({
  id: z.string().regex(/^[1-9]\d{0,8}$/, "Must be a positive integer"),
});

export type CreateBookingInput = z.infer<typeof createBookingSchema>;
