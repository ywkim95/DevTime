import type { Config } from 'drizzle-kit';
import dotenv from 'dotenv';
import path from 'path';
import { parse } from 'pg-connection-string';

// .env 로드
const envPath = process.env.NODE_ENV === 'test'
  ? path.resolve(process.cwd(), '.env.test')
  : process.env.NODE_ENV === 'production'
    ? path.resolve(process.cwd(), '.env.production')
    : path.resolve(process.cwd(), '.env');

dotenv.config({ path: envPath, override: true });

const parsed = parse(process.env.DATABASE_URL || '');

if (!parsed.host || !parsed.database || !parsed.user || !parsed.password) {
  throw new Error('Invalid DATABASE_URL format');
}

export default {
  schema: './src/db/schema/*',
  out: './drizzle',
  dialect: 'postgresql',
  dbCredentials: {
    host: parsed.host,
    database: parsed.database,
    user: parsed.user,
    password: parsed.password,
    ssl: process.env.NODE_ENV === 'production' ? {
      rejectUnauthorized: false
    } : false
  }
} satisfies Config;
