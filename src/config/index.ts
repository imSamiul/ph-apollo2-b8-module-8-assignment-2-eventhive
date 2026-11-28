import dotenv from 'dotenv';
import path from 'path';
dotenv.config({
  path: path.join(process.cwd(), '.env'),
});

const config = {
  port: process.env.PORT || 3000,

  allowedOrigins: process.env.ALLOW_ORIGINS,
  databaseUrl: process.env.DATABASE_URL,
};
export default config;
