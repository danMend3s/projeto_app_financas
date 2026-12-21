import dotenv from 'dotenv';
import pg from 'pg';

dotenv.config({ path: '../.env' });
dotenv.config();

const { Pool } = pg;

const usarSsl = process.env.DATABASE_SSL === 'true';

export const pool = process.env.DATABASE_URL
  ? new Pool({
      connectionString: process.env.DATABASE_URL,
      ssl: usarSsl ? { rejectUnauthorized: false } : undefined,
    })
  : new Pool({
      host: process.env.POSTGRES_HOST ?? 'localhost',
      port: Number(process.env.POSTGRES_PORT ?? 5432),
      user: process.env.POSTGRES_USER,
      password: process.env.POSTGRES_PASSWORD,
      database: process.env.POSTGRES_DB,
      ssl: usarSsl ? { rejectUnauthorized: false } : undefined,
    });