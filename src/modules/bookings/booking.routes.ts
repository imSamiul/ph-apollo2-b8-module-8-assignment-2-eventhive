import { Router } from 'express';
import { authMiddleware } from '../../middleware/auth.middleware';
import { authorizeMiddleware } from '../../middleware/authorize.middleware';
import { validateRequest } from '../../middleware/validate.middleware';

import { bookingController } from './booking.controller';
import { bookEventTicketSchema } from './booking.validation';

const router: Router = Router();

router.post(
  '/',
  authMiddleware,
  authorizeMiddleware('attendee', 'organizer'),
  validateRequest(bookEventTicketSchema),
  bookingController.bookEventTicket,
);

router.get('/', authMiddleware, bookingController.getBookingsByUserId);

export const bookingRoutes = router;
