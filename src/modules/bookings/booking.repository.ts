import { pool } from '../../db';
import type {
  TBookingWithEvent,
  TCreateTicketBookingInput,
  TCreateTicketBookingResponse,
} from '../../types/booking.types';

async function getConfirmedTicketsCountByEventId(
  eventId: number,
): Promise<number> {
  const result = await pool.query(
    `SELECT COALESCE(SUM(tickets_booked), 0)::int AS sold FROM bookings WHERE event_id = $1 AND status = 'confirmed'`,
    [eventId],
  );

  return result.rows[0].sold;
}

async function createTicketBooking(
  payload: TCreateTicketBookingInput,
): Promise<TCreateTicketBookingResponse> {
  const result = await pool.query(
    `INSERT INTO bookings (event_id, attendee_id, tickets_booked, total_price)
     VALUES ($1, $2, $3, $4)
     RETURNING *`,
    [
      payload.event_id,
      payload.attendee_id,
      payload.tickets_booked,
      payload.total_price,
    ],
  );
  return result.rows[0];
}

async function getBookingsByUserId(
  userId: number,
): Promise<TBookingWithEvent[]> {
  const result = await pool.query(
    `SELECT
       b.id,
       b.tickets_booked,
       b.total_price,
       b.status,
       b.created_at,
       e.id AS event_id,
       e.title AS event_title,
       e.date AS event_date,
       e.location AS event_location
     FROM bookings b
     JOIN events e ON b.event_id = e.id
     WHERE b.attendee_id = $1
     ORDER BY b.created_at DESC`,
    [userId],
  );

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

async function getBookingById(
  bookingId: number,
): Promise<TCreateTicketBookingResponse> {
  const result = await pool.query(`SELECT * FROM bookings WHERE id = $1`, [
    bookingId,
  ]);
  return result.rows[0];
}

async function cancelBooking(
  bookingId: number,
): Promise<TCreateTicketBookingResponse> {
  const result = await pool.query(
    `UPDATE bookings
     SET status = 'cancelled', updated_at = NOW()
     WHERE id = $1
     RETURNING *`,
    [bookingId],
  );
  return result.rows[0];
}
export const bookingRepository = {
  getConfirmedTicketsCountByEventId,
  createTicketBooking,
  getBookingsByUserId,
  getBookingById,
  cancelBooking,
};
