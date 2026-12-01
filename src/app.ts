import cors from 'cors';
import express, {
  type Application,
  type Request,
  type Response,
} from 'express';
import { corsOptions } from './config/cors';
import { globalErrorHandler } from './middleware/error.middleware';
import { requestLogger } from './middleware/logger.middleware';
import { authRoutes } from './modules/auth/auth.routes';
import { bookingRoutes } from './modules/bookings/booking.routes';
import { eventRoutes } from './modules/events/event.routes';
import { sendResponse } from './utils/sendResponse';
const app: Application = express();

app.use(cors(corsOptions));

app.use(express.json());
app.use(requestLogger);

app.get('/health', (req: Request, res: Response) => {
  res.status(200).json({ status: 'OK', message: 'Server is healthy' });
});

const moduleRoutes = [
  { path: '/auth', route: authRoutes },
  { path: '/events', route: eventRoutes },
  { path: '/bookings', route: bookingRoutes },
];
moduleRoutes.forEach((r) => {
  app.use(`/api/v1${r.path}`, r.route);
});

// Catch-all 404 handler for unmatched routes
app.use((req: Request, res: Response) => {
  return sendResponse(res, {
    statusCode: 404,
    success: false,
    message: `Route ${req.originalUrl} not found`,
  });
});

app.use(globalErrorHandler);

export default app;
