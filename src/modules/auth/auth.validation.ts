import { z } from "zod";

// Trim spaces, make it lowercase, then check it looks like an email.
const email = z.string().trim().toLowerCase().max(255).pipe(z.email());

export const signupSchema = z.object({
  name: z.string().trim().min(1).max(255),
  email,
  // bcrypt only uses the first 72 characters, so we cap it there.
  password: z.string().min(6).max(72),
  role: z
    .enum(["attendee", "organizer"], {
      error: "Role must be either attendee or organizer",
    })
    .default("attendee"),
});

export const loginSchema = z.object({
  email,
  password: z.string().min(1),
});

export type SignupInput = z.infer<typeof signupSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
