import { z } from 'zod';

export const idParamSchema = z.object({
  id: z.coerce
    .number({ error: 'ID must be a valid number' })
    .int('ID must be an integer')
    .positive('ID must be a positive integer')
    .max(2147483647, 'ID is out of range'),
});
