import { pool } from '../../config/db';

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
<<<<<<< HEAD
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
=======
      price,
      organizer_id,
    } = payload;
  
    const result = await pool.query(
      `INSERT INTO events (title, description, category, date, location, total_seats, available_seats, price, organizer_id)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       RETURNING *;`,
      [title, description, category, date, location, total_seats,available_seats, price, organizer_id]
    );
  
    return result.rows[0];
  };
  
>>>>>>> a99466f640d76265f81baf2b22f5ad137197e0ae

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
