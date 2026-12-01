import { pool } from '../../db';

async function getConfirmedTicketsCountByEventId(
  eventId: number,
): Promise<number> {
  const result = await pool.query(
    `SELECT COALESCE(SUM(tickets_booked), 0)::int AS sold FROM bookings WHERE event_id = $1 AND status = 'confirmed'`,
    [eventId],
  );

  return result.rows[0].sold;
}
export const bookingRepository = {
  getConfirmedTicketsCountByEventId,
};
