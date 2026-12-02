import type { Request, Response } from 'express';
import type { Server } from 'http';
import app from './app';
import config from './config';
import { initDB, pool } from './db';

let server: Server;
let dbInitPromise: Promise<void> | null = null;

const ensureDB = () => {
  if (!dbInitPromise) {
    dbInitPromise = initDB().catch((error) => {
      dbInitPromise = null;
      throw error;
    });
  }
  return dbInitPromise;
};

const main = async () => {
  try {
    await ensureDB();
    server = app.listen(config.port, () => {
      console.log(`Server application is running on port ${config.port}`);
    });
  } catch (error) {
    console.error('Server startup failed:', error);
    process.exit(1);
  }
};

const shutdown = async (signal: string) => {
  console.log(`${signal} received. Closing server...`);
  if (server) {
    server.close(async () => {
      await pool.end();
      process.exit(0);
    });
  } else {
    await pool.end();
    process.exit(0);
  }
};

if (!process.env.VERCEL) {
  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  main();
}

export default async function handler(req: Request, res: Response) {
  await ensureDB();
  return app(req, res);
}
