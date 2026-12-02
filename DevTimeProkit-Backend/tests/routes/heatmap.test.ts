import { app } from '../setup';
import { db } from '../../src/config/database';
import { studyHeatmap } from '../../src/db/schema/study-heatmap';
import { users } from '../../src/db/schema/users';
import { getColorLevel } from '../../src/utils/date-utils';
import { eq } from 'drizzle-orm';
import { hashPassword } from '../../src/utils/password';
import { goals } from '../../src/db/schema/goals';
import { timers } from '../../src/db/schema/timers';
import { tasks } from '../../src/db/schema/tasks';
import { studyReviews } from '../../src/db/schema/study-reviews';
import { timerCache } from '../../src/config/redis';

// 날짜 데이터 타입 정의
interface DayData {
  dayOfWeek: number;
  date: string | null;
  studyTimeHours: number;
  colorLevel: number;
}

describe('히트맵(바다) API 통합 테스트', () => {
  let accessToken: string;
  let userId: string;

  const testUser = {
    email: 'heatmap.test@example.com',
    password: 'Test124!',
    nickname: 'heatmapuser'
  };

  // 테스트 사용자 계정 생성 및 로그인
  beforeAll(async () => {
    // 회원가입을 API가 아닌 DB로 직접 수행 (timer 테스트 방식 참고)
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

  // 테스트 전 데이터 정리
  beforeEach(async () => {
    // 테스트마다 타이머 관련 데이터를 정리하되, 사용자는 유지
    await db.delete(tasks);
    await db.delete(studyReviews);
    await db.delete(studyHeatmap);
    await db.delete(timers);
    await db.delete(goals);
  });

  // 테스트 후 데이터 정리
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

  describe('GET /api/heatmap', () => {
    it('인증되지 않은 사용자는 401 에러를 반환해야 함', async () => {
      const response = await app.inject({
        method: 'GET',
        url: '/api/heatmap'
      });

      expect(response.statusCode).toBe(401);
    });

    it('히트맵 데이터가 없을 경우 빈 배열을 반환해야 함', async () => {
      const response = await app.inject({
        method: 'GET',
        url: '/api/heatmap',
        headers: {
          Authorization: `Bearer ${accessToken}`
        }
      });

      expect(response.statusCode).toBe(200);
      const result = JSON.parse(response.body);
      expect(result).toHaveProperty('heatmap');
      expect(Array.isArray(result.heatmap)).toBe(true);
      expect(result.heatmap.length).toBe(0);
    });

    it('타이머 API를 통해 생성된 히트맵 데이터를 조회할 수 있어야 함', async () => {
      // 타이머 시작
      const startResponse = await app.inject({
        method: 'POST',
        url: '/api/timers',
        headers: {
          Authorization: `Bearer ${accessToken}`
        },
        payload: {
          todayGoal: '테스트 공부 목표',
          tasks: ['테스트 작업 1', '테스트 작업 2']
        }
      });

      expect(startResponse.statusCode).toBe(201);
      const startBody = JSON.parse(startResponse.body);
      const timerId = startBody.timerId;

      // 10초 뒤 타이머 종료 (실제 시간은 simulated)
      const now = new Date();
      const splitTimes = [
        {
          date: now.toISOString(),
          timeSpent: 3600000 // 1시간 (밀리초 단위)
        }
      ];

      // 타이머 시작 시간을 1시간 전으로 조작 (유효성 검사 통과 위함)
      await db
        .update(timers)
        .set({
          startTime: new Date(now.getTime() - 3600000) // 1시간 전 (3,600,000ms)
        })
        .where(eq(timers.id, timerId));

      // Redis 캐시 무효화 (DB에서 변경된 시간을 조회하도록)
      await timerCache.invalidate(timerId);

      // 타이머 정지 (회고는 15자 이상이어야 함)
      const stopResponse = await app.inject({
        method: 'POST',
        url: `/api/timers/${timerId}/stop`,
        headers: {
          Authorization: `Bearer ${accessToken}`
        },
        payload: {
          splitTimes: splitTimes,
          review: '테스트 회고입니다. 이 내용은 15자 이상이어야 합니다.',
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

      // 히트맵 데이터 조회
      const heatmapResponse = await app.inject({
        method: 'GET',
        url: '/api/heatmap',
        headers: {
          Authorization: `Bearer ${accessToken}`
        }
      });

      expect(heatmapResponse.statusCode).toBe(200);
      const result = JSON.parse(heatmapResponse.body);
      expect(result).toHaveProperty('heatmap');
      expect(Array.isArray(result.heatmap)).toBe(true);
      expect(result.heatmap.length).toBeGreaterThan(0);

      // 응답 데이터 구조 검증
      const firstItem = result.heatmap[0];
      expect(firstItem).toHaveProperty('date');
      expect(firstItem).toHaveProperty('studyTimeHours');
      expect(firstItem).toHaveProperty('colorLevel');

      // 색상 레벨 검증
      const hours = firstItem.studyTimeHours;
      // 1시간 학습이므로 레벨 0 (0-2시간)
      expect(firstItem.colorLevel).toBe(0);
    });
  });
}); 