import { z } from 'zod';

export const eventSchema = z.object({
  title: z
    .string({ error: 'Title is required' })
    .trim()
    .min(1, 'Title cannot be empty')
    .max(255, 'Title is too long'),
  description: z
    .string({ error: 'Description is required' })
    .trim()
    .min(1, 'Description cannot be empty')
    .max(1000, 'Description is too long'),
  category: z
    .string({ error: 'Category is required' })
    .trim()
    .min(1, 'Category cannot be empty')
    .max(100, 'Category is too long'),
  date: z
    .string({ error: 'Date is required' })
    .refine((date) => !isNaN(Date.parse(date)), {
      message: 'Invalid date format',
    }),
  location: z
    .string({ error: 'Location is required' })
    .trim()
    .min(1, 'Location cannot be empty')
    .max(255, 'Location is too long'),
  total_seats: z
    .number({ error: 'Total seats must be a number' })
    .int('Total seats must be an integer')
    .positive('Total seats must be a positive number')
    .max(2147483647, 'Total seats exceeds maximum allowed limit'),
  price: z
    .number({ error: 'Price must be a number' })
    .nonnegative('Price must be a non-negative number')
    .max(99999999.99, 'Price exceeds maximum allowed limit')
    .refine((val) => Number(val.toFixed(2)) === val, {
      message: 'Price can have at most 2 decimal places',
    }),
});

export const updateEventSchema = eventSchema
  .partial()
  .refine((data) => Object.values(data).some((value) => value !== undefined), {
    message: 'At least one field must be provided for update',
  });
