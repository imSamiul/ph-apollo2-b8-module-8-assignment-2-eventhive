import { Router } from 'express';
import { authMiddleware } from '../../middleware/auth.middleware';
import { authorizeMiddleware } from '../../middleware/authorize.middleware';
import {
  validateParams,
  validateRequest,
} from '../../middleware/validate.middleware';

import { idParamSchema } from '../../utils/common.validation';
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

router.patch(
  '/:id/cancel',
  authMiddleware,
  authorizeMiddleware('organizer', 'attendee'),
  validateParams(idParamSchema),
  bookingController.cancelBooking,
);

export const bookingRoutes = router;
