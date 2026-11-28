import cors from 'cors';
import express, {
  type Application,
  type Request,
  type Response,
} from 'express';
import { corsOptions } from './config/cors';
import { globalErrorHandler } from './middleware/error.middleware';
import { requestLogger } from './middleware/logger.middleware';
const app: Application = express();

app.use(cors(corsOptions));

app.use(express.json());
app.use(requestLogger);

app.get('/health', (req: Request, res: Response) => {
  res.status(200).json({ status: 'OK', message: 'Server is healthy' });
});

app.use(globalErrorHandler);

export default app;
