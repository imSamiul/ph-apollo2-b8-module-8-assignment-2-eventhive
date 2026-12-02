import { z } from 'zod';

export const bookEventTicketSchema = z.object({
  event_id: z
    .number({ error: 'Event ID must be a number' })
    .int('Event ID must be an integer')
    .positive('Event ID must be a positive integer')
    .max(2147483647, 'Event ID is out of range'),
  tickets_booked: z
    .number({ error: 'Tickets booked must be a number' })
    .int('Tickets booked must be an integer')
    .min(1, 'Must be at least 1')
    .max(2147483647, 'Tickets booked exceeds maximum allowed limit'),
});
