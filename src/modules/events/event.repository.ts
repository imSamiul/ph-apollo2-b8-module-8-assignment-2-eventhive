import { pool } from '../../db';
import type {
  TCreateEventInput,
  TEventResponse,
  TEventUpdatePayload,
  TEventWithOrganizer,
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

async function getAllEvents(search?: string): Promise<TEventResponse[]> {
  if (search) {
    const result = await pool.query<TEventResponse>(
      `SELECT * FROM events
      WHERE title ILIKE $1 OR description ILIKE $1 ORDER BY created_at DESC`,
      [`%${search}%`],
    );
    return result.rows;
  }
  const result = await pool.query<TEventResponse>(
    'SELECT * FROM events ORDER BY created_at DESC',
  );
  return result.rows;
}

async function getEventById(id: number): Promise<TEventWithOrganizer | null> {
  const result = await pool.query(
    `SELECT e.*, u.id AS organizer_id, u.name AS organizer_name, u.email AS organizer_email
     FROM events e
     JOIN users u ON e.organizer_id = u.id
     WHERE e.id = $1`,
    [id],
  );
  const row = result.rows[0];
  if (!row) {
    return null;
  }
  const { organizer_name, organizer_email, ...eventData } = row;
  return {
    ...eventData,
    organizer: {
      id: eventData.organizer_id,
      name: organizer_name,
      email: organizer_email,
    },
  };
}

async function updateEventById(
  id: number,
  payload: TEventUpdatePayload,
): Promise<TEventResponse | null> {
  const result = await pool.query<TEventResponse>(
    `UPDATE events
     SET
     title= COALESCE($1, title),
      description = COALESCE($2, description),
      category= COALESCE($3, category),
      date = COALESCE($4, date),
      location = COALESCE($5, location),
      total_seats = COALESCE($6, total_seats),
      available_seats = COALESCE($7, available_seats),
      price= COALESCE($8, price),
      updated_at = NOW()
      WHERE id = $9
      RETURNING *`,
    [
      payload.title ?? null,
      payload.description ?? null,
      payload.category ?? null,
      payload.date ?? null,
      payload.location ?? null,
      payload.total_seats ?? null,
      payload.available_seats ?? null,
      payload.price ?? null,
      id,
    ],
  );

  return result.rows[0] ?? null;
}

async function deleteEventById(id: number): Promise<boolean> {
  const result = await pool.query('DELETE FROM events WHERE id = $1', [id]);
  return (result.rowCount ?? 0) > 0;
}

export const eventRepository = {
  createEvent,
  getAllEvents,
  getEventById,
  updateEventById,
  deleteEventById,
};
