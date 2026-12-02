
import { RequestHandler } from "express";
import { sendSuccess } from "../../utils/response";
import * as bookingService from "./booking.service";

export const createBooking: RequestHandler = async (req, res) => {
  // attendee_id comes from the verified token, never from the request body.
  const booking = await bookingService.createBooking(req.user.id, req.body);
  sendSuccess(res, 201, "Tickets booked successfully", booking);
};

export const getUserBookings: RequestHandler = async (req, res) => {
  const bookings = await bookingService.getUserBookings(req.user.id);
  sendSuccess(res, 200, "Bookings retrieved successfully", bookings);
};

export const cancelBooking: RequestHandler = async (req, res) => {
  const booking = await bookingService.cancelBooking(
    Number(req.params.id),
    req.user.id,
  );
  sendSuccess(res, 200, "Booking cancelled successfully", booking);
};
