import express, { Router } from 'express';
import { authMiddleware } from '../../middleware/auth.middleware';
import { authorizeMiddleware } from '../../middleware/authorize.middleware';
import {
  validateParams,
  validateRequest,
} from '../../middleware/validate.middleware';
import { idParamSchema } from '../../utils/common.validation';
import { eventController } from './event.controller';
import { eventSchema, updateEventSchema } from './event.validation';

const router: Router = express.Router();

router.post(
  '/',
  authMiddleware,
  authorizeMiddleware('organizer'),
  validateRequest(eventSchema),
  eventController.createEvent,
);

router.get('/', eventController.getAllEvents);
router.get('/:id', validateParams(idParamSchema), eventController.getEventById);
router.patch(
  '/:id',
  authMiddleware,
  authorizeMiddleware('organizer'),
  validateParams(idParamSchema),
  validateRequest(updateEventSchema),
  eventController.updateEvent,
);
router.delete(
  '/:id',
  authMiddleware,
  authorizeMiddleware('organizer'),
  validateParams(idParamSchema),
  eventController.deleteEvent,
);

export const eventRoutes = router;
