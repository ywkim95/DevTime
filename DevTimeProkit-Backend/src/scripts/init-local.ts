import path from 'path';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { initDb, pool } from '../config/database';
import { seed } from './seed';

async function initLocal() {
  console.log('🔄 로컬 환경 초기화 시작...');

  const { db } = await initDb();

  console.log('📦 데이터베이스 마이그레이션 실행 중...');
  await migrate(db, { migrationsFolder: path.join(process.cwd(), 'drizzle') });
  console.log('✅ 마이그레이션 완료');

  console.log('🌱 시드 데이터 생성 중...');
  await seed();
  console.log('✅ 시드 데이터 준비 완료');
}

if (require.main === module) {
  initLocal()
    .then(async () => {
      if (pool) {
        await pool.end();
      }
      process.exit(0);
    })
    .catch(async (error) => {
      console.error('❌ 로컬 환경 초기화 실패:', error);
      if (pool) {
        await pool.end();
      }
      process.exit(1);
    });
}

export { initLocal };
