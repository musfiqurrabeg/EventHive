// Teaches TypeScript that Express's Request has a `user` property.
declare global {
  namespace Express {
    interface Request {
      // Set by the `authenticate` middleware from the verified JWT payload.
      // Only read it on routes that run `authenticate` first.
      user: {
        id: number;
        role: "attendee" | "organizer";
      };
    }
  }
}
export {};