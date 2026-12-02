import { Db, pool } from "../../config/db";
import { CreateEventInput, UpdateEventInput } from "./event.validation";

export interface Event {
  id: number;
  title: string;
  description: string;
  category: string;
  date: Date;
  location: string;
  total_seats: number;
  available_seats: number;
  price: string;
  organizer_id: number;
  created_at: Date;
  updated_at: Date;
}

export interface EventWithOrganizer extends Event {
  organizer: { id: number; name: string; email: string };
}

// Updateble Columns
const UPDATABLE_COLUMNS = [
  "title",
  "description",
  "category",
  "date",
  "location",
  "total_seats",
  "price",
] as const;

// Makes %, _ and \ in the search text match literally inside ILIKE.
function escapeLike(text: string): string {
  return text.replace(/[\\%_]/g, "\\$&");
}

export async function createEvent(
  db: Db,
  organizerId: number,
  data: CreateEventInput,
): Promise<Event> {
  // $6 is used twice: available_seats starts equal to total_seats.
  const result = await db.query<Event>(
    `INSERT INTO events
       (title, description, category, date, location,
        total_seats, available_seats, price, organizer_id)
     VALUES ($1, $2, $3, $4, $5, $6, $6, $7, $8)
     RETURNING *`,
    [
      data.title,
      data.description,
      data.category,
      data.date,
      data.location,
      data.total_seats,
      data.price,
      organizerId,
    ],
  );
  return result.rows[0];
}

export async function findAllEvents(search?: string): Promise<Event[]> {
  const pattern = search ? `%${escapeLike(search)}%` : null;
  const result = await pool.query<Event>(
    `SELECT * FROM events
     WHERE $1::text IS NULL OR title ILIKE $1 OR description ILIKE $1
     ORDER BY created_at DESC, id DESC`,
    [pattern],
  );
  return result.rows;
}

export async function findEventById(
  db: Db,
  id: number,
): Promise<Event | undefined> {
  const result = await db.query<Event>("SELECT * FROM events WHERE id = $1", [
    id,
  ]);
  return result.rows[0];
}

// Same as above, but locks the row until the transaction ends, so two
// requests cannot change the same event's seats at the same time.
export async function findEventByIdForUpdate(
  db: Db,
  id: number,
): Promise<Event | undefined> {
  const result = await db.query<Event>(
    "SELECT * FROM events WHERE id = $1 FOR UPDATE",
    [id],
  );
  return result.rows[0];
}

export async function findEventWithOrganizerById(
  id: number,
): Promise<EventWithOrganizer | undefined> {
  const result = await pool.query<EventWithOrganizer>(
    `SELECT e.*,
            json_build_object('id', u.id, 'name', u.name, 'email', u.email) AS organizer
     FROM events e
     JOIN users u ON u.id = e.organizer_id
     WHERE e.id = $1`,
    [id],
  );
  return result.rows[0];
}

// Updates only the fields that were sent. `availableSeats` is passed
// separately because the service calculates it (it is never user input).
export async function updateEvent(
  db: Db,
  id: number,
  fields: UpdateEventInput,
  availableSeats?: number,
): Promise<Event> {
  const assignments: string[] = [];
  const values: unknown[] = [];

  for (const column of UPDATABLE_COLUMNS) {
    if (fields[column] !== undefined) {
      values.push(fields[column]);
      assignments.push(`${column} = $${values.length}`);
    }
  }
  if (availableSeats !== undefined) {
    values.push(availableSeats);
    assignments.push(`available_seats = $${values.length}`);
  }
  assignments.push("updated_at = NOW()");

  values.push(id);
  const result = await db.query<Event>(
    `UPDATE events SET ${assignments.join(", ")}
     WHERE id = $${values.length}
     RETURNING *`,
    values,
  );
  return result.rows[0];
}

export async function deleteEvent(db: Db, id: number): Promise<void> {
  await db.query("DELETE FROM events WHERE id = $1", [id]);
}

// Total tickets in confirmed bookings of this event.
export async function countSoldTickets(
  db: Db,
  eventId: number,
): Promise<number> {
  const result = await db.query<{ sold: number }>(
    `SELECT COALESCE(SUM(tickets_booked), 0)::int AS sold
     FROM bookings
     WHERE event_id = $1 AND status = 'confirmed'`,
    [eventId],
  );
  return result.rows[0].sold;
}

// Adds `change` to available_seats (negative to take seats, positive to give back).
export async function changeAvailableSeats(
  db: Db,
  eventId: number,
  change: number,
): Promise<void> {
  await db.query(
    `UPDATE events
     SET available_seats = available_seats + $1, updated_at = NOW()
     WHERE id = $2`,
    [change, eventId],
  );
}
