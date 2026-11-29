import { pool } from '../../db';
import type {
  TCreateEventInput,
  TEventResponse,
} from '../../types/event.types';

async function createEvent(
  data: TCreateEventInput & { organizer_id: number },
): Promise<TEventResponse> {
  const result = await pool.query<TEventResponse>(
    `INSERT INTO events (
       title, description, category, date, location,
       total_seats, available_seats, price, organizer_id
     )
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
     RETURNING *`,
    [
      data.title,
      data.description,
      data.category,
      data.date,
      data.location,
      data.total_seats,
      data.total_seats, // available_seats initialized equal to total_seats
      data.price,
      data.organizer_id,
    ],
  );
  return result.rows[0]!;
}

export const eventRepository = { createEvent };
