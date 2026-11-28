import type { Server } from 'http';
import app from './app';
import config from './config';
import { initDB, pool } from './db';

let server: Server;

const main = async () => {
  try {
    await initDB();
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

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

main();
