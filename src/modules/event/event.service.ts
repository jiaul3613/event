import { pool } from '../../config/db';
import { AppError } from '../../utils/AppError';

interface CreateEventPayload {
  title: string;
  description: string;
  category: string;
  date: string;
  location: string;
  total_seats: number;
  price: number;
}

export const createEventInDB = async (
  payload: CreateEventPayload,
  organizerId: number
) => {
  const { title, description, category, date, location, total_seats, price } = payload;

  const query = `
    INSERT INTO events (
      title,
      description,
      category,
      date,
      location,
      total_seats,
      available_seats,
      price,
      organizer_id
    )
    VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
    RETURNING
      id,
      title,
      description,
      category,
      date,
      location,
      total_seats,
      available_seats,
      price,
      organizer_id,
      created_at,
      updated_at;
  `;

  const values = [
    title,
    description,
    category,
    date,
    location,
    total_seats,
    total_seats, // initialized equal to total_seats
    price,
    organizerId,
  ];

  const result = await pool.query(query, values);
  return result.rows[0];
};

const getAllEvents = async (search?: string) => {
  if (search && search.trim() !== '') {
    const searchPattern = `%${search.trim()}%`;
    const query = `
      SELECT *
      FROM events
      WHERE title ILIKE $1 OR description ILIKE $1
      ORDER BY created_at DESC
    `;
    const result = await pool.query(query, [searchPattern]);
    return result.rows;
  }

  const query = `
    SELECT *
    FROM events
    ORDER BY created_at DESC
  `;
  const result = await pool.query(query);
  return result.rows;
};


const getEventById = async (eventId: number) => {
  const eventResult = await pool.query(
    `
      SELECT *
      FROM events
      WHERE id = $1
    `,
    [eventId]
  );

  if (eventResult.rowCount === 0) {
    throw new AppError(404, 'Event not found');
  }

  const event = eventResult.rows[0];

  const organizerResult = await pool.query(
    `
      SELECT id, name, email
      FROM users
      WHERE id = $1
    `,
    [event.organizer_id]
  );

  const organizer = organizerResult.rows[0] ?? null;

  return {
    ...event,
    organizer,
  };
};


export interface UpdateEventInput {
  title?: string;
  description?: string;
  category?: string;
  date?: string;
  location?: string;
  total_seats?: number;
  price?: number | string;
}

const ALLOWED_FIELDS = [
  'title',
  'description',
  'category',
  'date',
  'location',
  'total_seats',
  'price',
] as const;

const updateEvent = async (
  eventId: number,
  userId: number,
  payload: UpdateEventInput
) => {
  const existingResult = await pool.query(
    `
      SELECT *
      FROM events
      WHERE id = $1
    `,
    [eventId]
  );

  if (existingResult.rowCount === 0) {
    throw new AppError(404, 'Event not found');
  }

  const existingEvent = existingResult.rows[0];

  if (existingEvent.organizer_id !== userId) {
    throw new AppError(403, 'You are not allowed to update this event');
  }

  const updates: Record<string, unknown> = {};

  for (const field of ALLOWED_FIELDS) {
    if (payload[field] !== undefined) {
      updates[field] = payload[field];
    }
  }

  if (Object.keys(updates).length === 0) {
    throw new AppError(400, 'At least one updatable field is required');
  }

  if (updates.total_seats !== undefined) {
    const newTotalSeats = Number(updates.total_seats);

    if (!Number.isInteger(newTotalSeats) || newTotalSeats <= 0) {
      throw new AppError(400, 'total_seats must be a positive integer');
    }

    const soldResult = await pool.query(
      `
        SELECT COALESCE(SUM(tickets_booked), 0)::int AS sold
        FROM bookings
        WHERE event_id = $1 AND status = 'confirmed'
      `,
      [eventId]
    );

    const soldTickets = Number(soldResult.rows[0]?.sold ?? 0);
    const recalculatedAvailableSeats = newTotalSeats - soldTickets;

    if (recalculatedAvailableSeats < 0) {
      throw new AppError(
        400,
        `total_seats cannot be less than confirmed tickets already sold (${soldTickets})`
      );
    }

    updates.total_seats = newTotalSeats;
    updates.available_seats = recalculatedAvailableSeats;
  }

  const setClauses: string[] = [];
  const values: unknown[] = [];
  let paramIndex = 1;

  for (const [column, value] of Object.entries(updates)) {
    setClauses.push(`${column} = $${paramIndex}`);
    values.push(value);
    paramIndex++;
  }

  setClauses.push(`updated_at = NOW()`);
  values.push(eventId);

  const query = `
    UPDATE events
    SET ${setClauses.join(', ')}
    WHERE id = $${paramIndex}
    RETURNING *
  `;

  const updatedResult = await pool.query(query, values);
  return updatedResult.rows[0];
};

const deleteEvent = async (eventId: number, userId: number): Promise<void> => {
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    const eventResult = await client.query(
      `
        SELECT id, organizer_id
        FROM events
        WHERE id = $1
        FOR UPDATE
      `,
      [eventId]
    );

    if (eventResult.rowCount === 0) {
      throw new AppError(404, 'Event not found');
    }

    const event = eventResult.rows[0];

    if (event.organizer_id !== userId) {
      throw new AppError(403, 'You are not allowed to delete this event');
    }

    const confirmedBookingsResult = await client.query(
      `
        SELECT 1
        FROM bookings
        WHERE event_id = $1 AND status = 'confirmed'
        LIMIT 1
      `,
      [eventId]
    );

    if ((confirmedBookingsResult.rowCount ?? 0) > 0) {
      throw new AppError(
        400,
        'Cannot delete event because it has confirmed bookings'
      );
    }

    // Remove any remaining (e.g., cancelled) bookings before deleting the event
    await client.query(
      `
        DELETE FROM bookings
        WHERE event_id = $1
      `,
      [eventId]
    );

    await client.query(
      `
        DELETE FROM events
        WHERE id = $1
      `,
      [eventId]
    );

    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
};




export const EventService = {
  getAllEvents,
  getEventById,
  updateEvent,
  deleteEvent,
};
