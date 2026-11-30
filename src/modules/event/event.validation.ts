import { z } from 'zod';

export const createEventSchema = z.object({
  body: z.object({
    title: z.string().min(1, 'Title is required'),
    description: z.string().min(1, 'Description is required'),
    category: z.string().min(1, 'Category is required'),
    date: z.string().datetime({ message: 'Valid ISO 8601 date string is required' }),
    location: z.string().min(1, 'Location is required'),
    total_seats: z.number().int().positive('Total seats must be greater than 0'),
    price: z.number().min(0, 'Price must be 0 or greater'),
  }),
});