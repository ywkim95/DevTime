import { FastifyInstance } from 'fastify';
import { buildServer } from '../src/server';
import { redisClient } from '../src/config/redis';
import { db, pool } from '../src/config/database';

// 개별 스키마 임포트
import { studyHeatmap } from '../src/db/schema/study-heatmap';
import { timers } from '../src/db/schema/timers';
import { tasks } from '../src/db/schema/tasks';
import { goals } from '../src/db/schema/goals';
import { profileTechStacks } from '../src/db/schema/profile-tech-stacks';
import { profiles } from '../src/db/schema/profiles';
import { techStacks } from '../src/db/schema/tech-stacks';
import { users } from '../src/db/schema/users';

export let app: FastifyInstance;

/**
 * 데이터베이스 테이블 초기화
 * 의존성 순서를 고려하여 삭제
 */
const clearDatabase = async () => {
  // 외래키 제약조건을 고려하여 의존성이 있는 테이블부터 순서대로 삭제
  const tables = [
    studyHeatmap,
    timers,
    tasks,
    goals,
    profileTechStacks,
    profiles,
    techStacks,
    users,
  ];

  for (const table of tables) {
    await db.delete(table);
  }
};

/**
 * Redis 연결 종료
 */
const disconnectRedis = async () => {
  try {
    if (redisClient.isOpen) {
      await redisClient.disconnect();
    }
  } catch (error) {
    console.error('Redis 연결 종료 중 오류:', error);
  }
};

/**
 * Database 연결 종료
 */
const disconnectDatabase = async () => {
  try {
    await pool.end();
  } catch (error) {
    if (error instanceof Error && !error.message.includes('after calling end')) {
      throw error;
    }
  }
};

/**
 * 테스트 환경 리소스 정리
 */
const cleanupTestResources = async () => {
  if (process.env.NODE_ENV === 'test') {
    await disconnectRedis();
    await disconnectDatabase();
  }
};

// 테스트 전 설정
beforeAll(async () => {
  app = await buildServer();
  await clearDatabase();
});

// 테스트 후 정리
afterAll(async () => {
  try {
    await app.close();
    jest.clearAllTimers();
    await cleanupTestResources();
  } catch (error) {
    console.error('테스트 환경 정리 중 오류:', error);
    throw error;
  }
}); 