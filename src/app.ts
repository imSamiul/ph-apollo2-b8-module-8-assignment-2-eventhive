import cors from 'cors';
import express, { type Application } from 'express';
import { corsOptions } from './config/cors';
const app: Application = express();

app.use(cors(corsOptions));

export default app;
