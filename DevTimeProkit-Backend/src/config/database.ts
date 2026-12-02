import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import { config } from '.';

let pool: Pool;
let db: ReturnType<typeof drizzle>;

export async function initDb() {
  pool = new Pool({
    connectionString: process.env.DATABASE_URL || config.db.url,
    ssl: false
  });
  db = drizzle(pool);
  console.log('✅ DB 연결 초기화 완료!');

  return { pool, db };
}

export { pool, db };
