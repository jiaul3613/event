import { pool } from '../../config/db';
import { AppError } from '../../utils/AppError';

export interface CreateBookingInput {
  event_id: number;
  tickets_booked: number;
}

const createBooking = async (
  attendeeId: number,
  payload: CreateBookingInput
) => {
  const { event_id, tickets_booked } = payload;
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    const eventResult = await client.query(
      `
        SELECT id, organizer_id, date, available_seats, price
        FROM events
        WHERE id = $1
        FOR UPDATE
      `,
      [event_id]
    );

    if (eventResult.rowCount === 0) {
      throw new AppError(404, 'Event not found');
    }

    const event = eventResult.rows[0];

    if (event.organizer_id === attendeeId) {
      throw new AppError(403, 'Organizers cannot book their own events');
    }

    if (new Date(event.date).getTime() <= Date.now()) {
      throw new AppError(400, 'Cannot book tickets for an event that has already passed');
    }

    if (event.available_seats < tickets_booked) {
      throw new AppError(400, 'Sold out or insufficient seats available');
    }

    // Calculate total_price safely in cents to avoid floating-point drift
    const unitPriceCents = Math.round(Number(event.price) * 100);
    const totalPrice = ((unitPriceCents * tickets_booked) / 100).toFixed(2);

    await client.query(
      `
        UPDATE events
        SET available_seats = available_seats - $1,
            updated_at = NOW()
        WHERE id = $2
      `,
      [tickets_booked, event_id]
    );

    const bookingResult = await client.query(
      `
        INSERT INTO bookings (
          event_id,
          attendee_id,
          tickets_booked,
          total_price,
          status
        )
        VALUES ($1, $2, $3, $4, 'confirmed')
        RETURNING *
      `,
      [event_id, attendeeId, tickets_booked, totalPrice]
    );

    await client.query('COMMIT');
    return bookingResult.rows[0];
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
};

const getUserBookings = async (userId: number) => {
    const query = `
      SELECT
        b.id,
        json_build_object(
          'id', e.id,
          'title', e.title,
          'date', e.date,
          'location', e.location
        ) AS event,
        b.tickets_booked,
        b.total_price,
        b.status,
        b.created_at
      FROM bookings b
      INNER JOIN events e ON b.event_id = e.id
      WHERE b.attendee_id = $1
      ORDER BY b.created_at DESC
    `;
  
    const result = await pool.query(query, [userId]);
    return result.rows;
};
  
const cancelBooking = async (bookingId: number, userId: number) => {
    const client = await pool.connect();
  
    try {
      await client.query('BEGIN');
  
      const bookingResult = await client.query(
        `
          SELECT
            b.id,
            b.event_id,
            b.attendee_id,
            b.tickets_booked,
            b.total_price,
            b.status,
            b.created_at,
            b.updated_at,
            e.date AS event_date
          FROM bookings b
          INNER JOIN events e ON b.event_id = e.id
          WHERE b.id = $1
          FOR UPDATE OF b, e
        `,
        [bookingId]
      );
  
      if (bookingResult.rowCount === 0) {
        throw new AppError(404, 'Booking not found');
      }
  
      const booking = bookingResult.rows[0];
  
      if (booking.attendee_id !== userId) {
        throw new AppError(403, 'You are not allowed to cancel this booking');
      }
  
      if (booking.status === 'cancelled') {
        throw new AppError(409, 'Booking is already cancelled');
      }
  
      if (new Date(booking.event_date).getTime() <= Date.now()) {
        throw new AppError(
          400,
          'Cannot cancel booking because the event has already passed'
        );
      }
  
      await client.query(
        `
          UPDATE events
          SET available_seats = available_seats + $1,
              updated_at = NOW()
          WHERE id = $2
        `,
        [booking.tickets_booked, booking.event_id]
      );
  
      const updatedBookingResult = await client.query(
        `
          UPDATE bookings
          SET status = 'cancelled',
              updated_at = NOW()
          WHERE id = $1
          RETURNING *
        `,
        [bookingId]
      );
  
      await client.query('COMMIT');
      return updatedBookingResult.rows[0];
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
};
  


export const BookingService = {
    createBooking,
    getUserBookings,
    cancelBooking,

};
