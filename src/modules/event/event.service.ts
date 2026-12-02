import { pool, withTransaction } from "../../config/db";
import { AppError } from "../../utils/AppError";
import { CreateEventInput, UpdateEventInput } from "./event.validation";
import * as eventRepository from "./event.repository";

export function createEvent(organizerId: number, data: CreateEventInput) {
  return eventRepository.createEvent(pool, organizerId, data);
}

export function getEvents(search?: string) {
  return eventRepository.findAllEvents(search?.trim() || undefined);
}

export async function getEventById(id: number) {
  const event = await eventRepository.findEventWithOrganizerById(id);
  if (!event) {
    throw new AppError(404, "Event not found");
  }
  return event;
}

export function updateEvent(
  eventId: number,
  userId: number,
  data: UpdateEventInput,
) {
  // The whole check-and-update runs in one transaction on a locked row,
  // so a booking cannot slip in between "count sold tickets" and "save".
  return withTransaction(async (client) => {
    const event = await eventRepository.findEventByIdForUpdate(client, eventId);
    if (!event) {
      throw new AppError(404, "Event not found");
    }
    if (event.organizer_id !== userId) {
      throw new AppError(403, "You can only modify your own events");
    }

    // Changing total_seats recalculates the available seats.
    let availableSeats: number | undefined;
    if (data.total_seats !== undefined) {
      const sold = await eventRepository.countSoldTickets(client, eventId);
      availableSeats = data.total_seats - sold;
      if (availableSeats < 0) {
        throw new AppError(
          400,
          `Total seats cannot be lower than the ${sold} tickets already sold`,
        );
      }
    }

    return eventRepository.updateEvent(client, eventId, data, availableSeats);
  });
}

export async function deleteEvent(eventId: number, userId: number) {
  await withTransaction(async (client) => {
    const event = await eventRepository.findEventByIdForUpdate(client, eventId);
    if (!event) {
      throw new AppError(404, "Event not found");
    }
    if (event.organizer_id !== userId) {
      throw new AppError(403, "You can only delete your own events");
    }

    const sold = await eventRepository.countSoldTickets(client, eventId);
    if (sold > 0) {
      throw new AppError(
        400,
        "Cannot delete an event that has confirmed bookings",
      );
    }

    await eventRepository.deleteEvent(client, eventId);
  });
}
