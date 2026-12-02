import { Router } from "express";
import { authenticate } from "../../middleware/auth.middleware";
import { validate } from "../../middleware/validate.middleware";
import * as bookingController from "./booking.controller";
import {
  bookingIdParamSchema,
  createBookingSchema,
} from "./booking.validation";

const router = Router();

// Every booking endpoint needs a logged-in user (attendee or organizer).
router.use(authenticate);

router.post(
  "/",
  validate({ body: createBookingSchema }),
  bookingController.createBooking,
);
router.get("/", bookingController.getUserBookings);
router.patch(
  "/:id/cancel",
  validate({ params: bookingIdParamSchema }),
  bookingController.cancelBooking,
);

export default router;
