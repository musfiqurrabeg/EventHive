import { Db, pool } from "../../config/db";

export interface Booking {
  id: number;
  event_id: number;
  attendee_id: number;
  tickets_booked: number;
  total_price: string;
  status: "confirmed" | "cancelled";
  created_at: Date;
  updated_at: Date;
}

// The shape of one item in "Get User Bookings".
export interface BookingWithEvent {
  id: number;
  event: { id: number; title: string; date: Date; location: string };
  tickets_booked: number;
  total_price: string;
  status: "confirmed" | "cancelled";
  created_at: Date;
}

export async function createBooking(
  db: Db,
  eventId: number,
  attendeeId: number,
  ticketsBooked: number,
): Promise<Booking> {
  const result = await db.query<Booking>(
    `INSERT INTO bookings (event_id, attendee_id, tickets_booked, total_price)
     SELECT id, $2::int, $3::int, price * $3::int
     FROM events
     WHERE id = $1
     RETURNING *`,
    [eventId, attendeeId, ticketsBooked],
  );
  return result.rows[0];
}

export async function findBookingById(
  db: Db,
  id: number,
): Promise<Booking | undefined> {
  const result = await db.query<Booking>(
    "SELECT * FROM bookings WHERE id = $1",
    [id],
  );
  return result.rows[0];
}

export async function findBookingsByAttendee(
  attendeeId: number,
): Promise<BookingWithEvent[]> {
  const result = await pool.query(
    `SELECT b.id, b.tickets_booked, b.total_price, b.status, b.created_at,
            e.id AS event_id, e.title AS event_title,
            e.date AS event_date, e.location AS event_location
     FROM bookings b
     JOIN events e ON e.id = b.event_id
     WHERE b.attendee_id = $1
     ORDER BY b.created_at DESC, b.id DESC`,
    [attendeeId],
  );

  // Build the nested `event` object in JavaScript, so the date stays a real
  // Date and is sent as "2026-12-10T10:00:00.000Z".
  return result.rows.map((row) => ({
    id: row.id,
    event: {
      id: row.event_id,
      title: row.event_title,
      date: row.event_date,
      location: row.event_location,
    },
    tickets_booked: row.tickets_booked,
    total_price: row.total_price,
    status: row.status,
    created_at: row.created_at,
  }));
}

export async function cancelBooking(db: Db, id: number): Promise<Booking> {
  const result = await db.query<Booking>(
    `UPDATE bookings
     SET status = 'cancelled', updated_at = NOW()
     WHERE id = $1
     RETURNING *`,
    [id],
  );
  return result.rows[0];
}
