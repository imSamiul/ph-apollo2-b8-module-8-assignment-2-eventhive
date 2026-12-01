import { pool } from '../../db';
import type {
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
export const bookingRepository = {
  getConfirmedTicketsCountByEventId,
  createTicketBooking,
};
