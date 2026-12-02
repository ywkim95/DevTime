import { app } from '../setup';
import { db } from '../../src/config/database';
import { users } from '../../src/db/schema/users';
import { goals } from '../../src/db/schema/goals';
import { timers } from '../../src/db/schema/timers';
import { tasks } from '../../src/db/schema/tasks';
import { studyReviews } from '../../src/db/schema/study-reviews';
import { studyHeatmap } from '../../src/db/schema/study-heatmap';
import { redisClient, activeTimerManager } from '../../src/config/redis';
import { hashPassword } from '../../src/utils/password';
import { eq } from 'drizzle-orm';

describe('공부 기록 통계 API 통합 테스트', () => {
  let accessToken: string;
  let timerId: string;
  let userId: string;

  const testUser = {
    email: 'stats.test@example.com',
    password: 'Test124!',
    nickname: 'stats'
  };

  beforeAll(async () => {
    // Redis 초기화
    await redisClient.flushAll();

    // 회원가입을 API가 아닌 DB로 직접 수행 (다른 테스트 방식 참고)
    const hashedPassword = await hashPassword(testUser.password);
    const [user] = await db.insert(users).values({
      email: testUser.email,
      password: hashedPassword,
      nickname: testUser.nickname
    }).returning();

    userId = user.id;

    // 로그인
    const loginResponse = await app.inject({
      method: 'POST',
      url: '/api/auth/login',
      payload: {
        email: testUser.email,
        password: testUser.password
      }
    });

    expect(loginResponse.statusCode).toBe(200);
    const loginBody = JSON.parse(loginResponse.body);
    accessToken = loginBody.accessToken;
  });

  // 각 테스트 전에 타이머 및 회고 데이터 생성
  beforeEach(async () => {
    // 기존 데이터 정리
    await redisClient.flushAll();
    await db.delete(tasks);
    await db.delete(studyReviews);
    await db.delete(timers);
    await db.delete(goals);
    await db.delete(studyHeatmap);

    // 타이머 시작 및 목표 생성
    const startResponse = await app.inject({
      method: 'POST',
      url: '/api/timers',
      headers: {
        authorization: `Bearer ${accessToken}`
      },
      payload: {
        todayGoal: '알고리즘 공부하기',
        tasks: ['백준 3문제', '리트코드 2문제']
      }
    });

    const startBody = JSON.parse(startResponse.body);
    timerId = startBody.timerId;

    // Redis에 타이머 상태 저장
    await activeTimerManager.setActiveTimer(userId, timerId);

    // 타이머 종료 및 회고 작성
    const stopResponse = await app.inject({
      method: 'POST',
      url: `/api/timers/${timerId}/stop`,
      headers: {
        authorization: `Bearer ${accessToken}`
      },
      payload: {
        splitTimes: [{
          date: new Date().toISOString(),
          timeSpent: 3600
        }],
        review: '오늘은 알고리즘 공부를 진행했습니다. BFS와 DFS의 차이점에 대해 깊이 이해할 수 있었고, 특히 그래프 탐색에서의 효율성 차이를 실감했습니다.',
        tasks: [
          {
            content: '백준 3문제',
            isCompleted: true
          },
          {
            content: '리트코드 2문제',
            isCompleted: false
          }
        ]
      }
    });

    expect(stopResponse.statusCode).toBe(200);
  });

  describe('GET /api/stats', () => {
    it('사용자의 공부 기록 통계를 조회할 수 있다', async () => {
      const response = await app.inject({
        method: 'GET',
        url: '/api/stats',
        headers: {
          authorization: `Bearer ${accessToken}`
        }
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);

      expect(body).toHaveProperty('totalStudyTime');
      expect(body).toHaveProperty('consecutiveDays');
      expect(body).toHaveProperty('taskCompletionRate');
      expect(body).toHaveProperty('averageDailyStudyTime');
      expect(body).toHaveProperty('weekdayStudyTime');
      expect(body.weekdayStudyTime).toHaveProperty('Monday');
      expect(body.weekdayStudyTime).toHaveProperty('Tuesday');
      expect(body.weekdayStudyTime).toHaveProperty('Wednesday');
      expect(body.weekdayStudyTime).toHaveProperty('Thursday');
      expect(body.weekdayStudyTime).toHaveProperty('Friday');
      expect(body.weekdayStudyTime).toHaveProperty('Saturday');
      expect(body.weekdayStudyTime).toHaveProperty('Sunday');
    });

    it('타이머 데이터가 없는 사용자는 기본값을 반환한다', async () => {
      // 기존 데이터 정리
      await redisClient.flushAll();
      await db.delete(tasks);
      await db.delete(studyReviews);
      await db.delete(timers);
      await db.delete(goals);
      await db.delete(studyHeatmap);

      const response = await app.inject({
        method: 'GET',
        url: '/api/stats',
        headers: {
          authorization: `Bearer ${accessToken}`
        }
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);

      expect(body.totalStudyTime).toBe(0);
      expect(body.consecutiveDays).toBe(0);
      expect(body.taskCompletionRate).toBe(0);
      expect(body.averageDailyStudyTime).toBe(0);
      expect(body.weekdayStudyTime).toEqual({
        Monday: 0,
        Tuesday: 0,
        Wednesday: 0,
        Thursday: 0,
        Friday: 0,
        Saturday: 0,
        Sunday: 0
      });
    });
  });

  // 테스트 종료 후 정리
  afterAll(async () => {
    // 외래키를 가진 테이블부터 순서대로 삭제
    await db.delete(tasks);
    await db.delete(studyReviews);
    await db.delete(studyHeatmap);
    await db.delete(timers);
    await db.delete(goals);
    // 마지막에 사용자 삭제
    await db.delete(users).where(eq(users.email, testUser.email));
  });
}); 