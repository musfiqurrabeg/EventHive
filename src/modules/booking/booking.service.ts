import { pool, withTransaction } from "../../config/db";
import { AppError } from "../../utils/AppError";
import {
  changeAvailableSeats,
  findEventByIdForUpdate,
} from "../event/event.repository";
import * as bookingRepository from "./booking.repository";
import { CreateBookingInput } from "./booking.validation";

function hasPassed(date: Date): boolean {
  return date.getTime() <= Date.now();
}

export function createBooking(userId: number, input: CreateBookingInput) {
  // One transaction, with the event row locked until it ends. Two people
  // booking the last seat at the same time are handled one after the other.
  return withTransaction(async (client) => {
    const event = await findEventByIdForUpdate(client, input.event_id);
    if (!event) {
      throw new AppError(404, "Event not found");
    }
    if (event.organizer_id === userId) {
      throw new AppError(403, "Organizers cannot book their own events");
    }
    if (hasPassed(event.date)) {
      throw new AppError(
        400,
        "Cannot book tickets for an event that has already passed",
      );
    }
    if (event.available_seats < input.tickets_booked) {
      throw new AppError(400, "Insufficient available seats for this event");
    }

    const booking = await bookingRepository.createBooking(
      client,
      event.id,
      userId,
      input.tickets_booked,
    );
    await changeAvailableSeats(client, event.id, -input.tickets_booked);
    return booking;
  });
}

export function getUserBookings(userId: number) {
  return bookingRepository.findBookingsByAttendee(userId);
}

export async function cancelBooking(bookingId: number, userId: number) {
  // 404 and 403 do not depend on anything that can change, so check them first.
  const found = await bookingRepository.findBookingById(pool, bookingId);
  if (!found) {
    throw new AppError(404, "Booking not found");
  }
  if (found.attendee_id !== userId) {
    throw new AppError(403, "You can only cancel your own bookings");
  }

  return withTransaction(async (client) => {
    // Lock the event first (same order everywhere), then read the booking
    // again, because it may have been cancelled while we waited for the lock.
    const event = await findEventByIdForUpdate(client, found.event_id);
    const booking = await bookingRepository.findBookingById(client, bookingId);
    if (!event || !booking) {
      throw new AppError(404, "Booking not found");
    }
    if (booking.status === "cancelled") {
      throw new AppError(409, "Booking is already cancelled");
    }
    if (hasPassed(event.date)) {
      throw new AppError(
        400,
        "Cannot cancel a booking after the event has started",
      );
    }

    const cancelled = await bookingRepository.cancelBooking(client, bookingId);
    await changeAvailableSeats(client, event.id, booking.tickets_booked);
    return cancelled;
  });
}
