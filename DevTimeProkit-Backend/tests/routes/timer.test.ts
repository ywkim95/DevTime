import { app } from '../setup';
import { db } from '../../src/config/database';
import { users } from '../../src/db/schema/users';
import { goals } from '../../src/db/schema/goals';
import { timers } from '../../src/db/schema/timers';
import { tasks } from '../../src/db/schema/tasks';
import { hashPassword } from '../../src/utils/password';
import { TIMER_MESSAGES } from '../../src/constants/error-messages';
import { eq } from 'drizzle-orm';
import { studyHeatmap } from '../../src/db/schema/study-heatmap';
import { studyReviews } from '../../src/db/schema/study-reviews';
import { activeTimerManager, redisClient } from '../../src/config/redis';

describe('Timer API 통합 테스트', () => {
  // 테스트 상수
  const TEST_USER = {
    email: 'timertest@example.com',
    password: 'timerTest12!@',
    nickname: '타이머테스트유저'
  } as const;

  const TEST_GOAL = {
    todayGoal: '알고리즘 공부',
    tasks: ['백준 3문제', '리트코드 2문제']
  } as const;

  const TEST_REVIEW = '알고리즘 문제를 3개 풀었다. 더 효율적인 방법을 찾아봐야겠다.' as const;

  let accessToken: string;
  let userId: string;

  // 헬퍼 함수
  const clearDatabase = async () => {
    await db.delete(tasks);
    await db.delete(studyReviews);
    await db.delete(timers);
    await db.delete(goals);
    await db.delete(studyHeatmap);
  };

  const clearRedis = async () => {
    await redisClient.flushAll();
  };

  const clearAll = async () => {
    await Promise.all([
      clearDatabase(),
      clearRedis()
    ]);
  };

  const startTimer = async () => {
    const response = await app.inject({
      method: 'POST',
      url: '/api/timers',
      headers: { authorization: `Bearer ${accessToken}` },
      payload: TEST_GOAL
    });

    const body = JSON.parse(response.body);
    return {
      timerId: body.timerId,
      studyLogId: body.studyLogId
    };
  };

  beforeAll(async () => {
    const hashedPassword = await hashPassword(TEST_USER.password);
    const [user] = await db.insert(users).values({
      email: TEST_USER.email,
      password: hashedPassword,
      nickname: TEST_USER.nickname
    }).returning();
    userId = user.id;

    const response = await app.inject({
      method: 'POST',
      url: '/api/auth/login',
      payload: {
        email: TEST_USER.email,
        password: TEST_USER.password
      }
    });

    accessToken = JSON.parse(response.body).accessToken;
    await clearRedis();
  });

  afterAll(async () => {
    await clearAll();
    await db.delete(users);
    await redisClient.quit();  // Redis 연결 종료
    await new Promise(resolve => setTimeout(resolve, 100)); // 연결 종료 대기
  });

  beforeEach(clearAll);

  describe('POST /api/timers', () => {
    it('목표와 타이머를 함께 생성할 수 있다', async () => {
      const response = await app.inject({
        method: 'POST',
        url: '/api/timers',
        headers: { authorization: `Bearer ${accessToken}` },
        payload: TEST_GOAL
      });

      const body = JSON.parse(response.body);

      expect(response.statusCode).toBe(201);
      expect(body.message).toBe(TIMER_MESSAGES.SUCCESS.STARTED);
      expect(body.studyLogId).toBeDefined();
      expect(body.timerId).toBeDefined();
      expect(body.startTime).toBeDefined();
      expect(new Date(body.startTime)).toBeInstanceOf(Date);

      const [goal] = await db
        .select()
        .from(goals)
        .where(eq(goals.id, body.studyLogId))
        .limit(1);

      const taskList = await db
        .select()
        .from(tasks)
        .where(eq(tasks.goalId, body.studyLogId));

      expect(goal).toBeDefined();
      expect(goal.title).toBe(TEST_GOAL.todayGoal);
      expect(taskList.map(t => t.content)).toEqual(TEST_GOAL.tasks);
    });

    it('목표가 비어있으면 에러가 발생한다', async () => {
      const activeTimer = await activeTimerManager.getActiveTimer(userId);
      expect(activeTimer).toBeNull();

      const response = await app.inject({
        method: 'POST',
        url: '/api/timers',
        headers: { authorization: `Bearer ${accessToken}` },
        payload: { todayGoal: '', tasks: [] }
      });

      const body = JSON.parse(response.body);

      expect(response.statusCode).toBe(400);
      expect(body.error.message).toBe('body/todayGoal must NOT have fewer than 1 characters');

      const timers = await db
        .select()
        .from(goals)
        .where(eq(goals.userId, userId));
      expect(timers.length).toBe(0);
    });

    it('목표가 30자를 초과하면 에러가 발생한다', async () => {
      const response = await app.inject({
        method: 'POST',
        url: '/api/timers',
        headers: { authorization: `Bearer ${accessToken}` },
        payload: { todayGoal: 'a'.repeat(31), tasks: [] }
      });

      const body = JSON.parse(response.body);

      expect(response.statusCode).toBe(400);
      expect(body.error.message).toBe('body/todayGoal must NOT have more than 30 characters');
    });

    it('할 일이 30자를 초과하면 에러가 발생한다', async () => {
      const response = await app.inject({
        method: 'POST',
        url: '/api/timers',
        headers: { authorization: `Bearer ${accessToken}` },
        payload: {
          todayGoal: '알고리즘 공부',
          tasks: ['a'.repeat(31)]
        }
      });

      const body = JSON.parse(response.body);

      expect(response.statusCode).toBe(400);
      expect(body.error.message).toBe('body/tasks/0 must NOT have more than 30 characters');
    });

    describe('이미 진행 중인 타이머가 있을 때', () => {
      let firstTimerId: string;

      beforeEach(async () => {
        await clearAll();
        const { timerId } = await startTimer();
        firstTimerId = timerId;
        await activeTimerManager.setActiveTimer(userId, firstTimerId);
      });

      it('기존 타이머가 있다는 메시지를 반환한다', async () => {
        const response = await app.inject({
          method: 'POST',
          url: '/api/timers',
          headers: { authorization: `Bearer ${accessToken}` },
          payload: {
            todayGoal: '다른 공부',
            tasks: ['다른 할 일']
          }
        });

        const body = JSON.parse(response.body);

        expect(response.statusCode).toBe(409);
        expect(body.error.message).toBe(TIMER_MESSAGES.ERROR.TIMER_ALREADY_RUNNING);
        expect(body.data.timerId).toBe(firstTimerId);
      });
    });
  });

  describe('POST /api/timers/:timerId/stop', () => {
    let timerId: string;
    let studyLogId: string;

    beforeEach(async () => {
      const timerInfo = await startTimer();
      timerId = timerInfo.timerId;
      studyLogId = timerInfo.studyLogId;
      await activeTimerManager.setActiveTimer(userId, timerId);
    });

    it('진행 중인 타이머를 종료하고 학습 회고를 저장할 수 있다', async () => {
      const stopPayload = {
        splitTimes: [{ date: new Date().toISOString(), timeSpent: 1800 }],
        review: TEST_REVIEW,
        tasks: [
          { content: '백준 3문제', isCompleted: true },
          { content: '리트코드 2문제', isCompleted: false }
        ]
      };

      const response = await app.inject({
        method: 'POST',
        url: `/api/timers/${timerId}/stop`,
        headers: { authorization: `Bearer ${accessToken}` },
        payload: stopPayload
      });

      const body = JSON.parse(response.body);

      expect(response.statusCode).toBe(200);
      expect(body.message).toBe(TIMER_MESSAGES.SUCCESS.STOPPED);
      expect(body.totalTime).toBe(1800);
      expect(body.endTime).toBeDefined();

      // 타이머 상태 확인
      const [timer] = await db
        .select()
        .from(timers)
        .where(eq(timers.id, timerId))
        .limit(1);

      expect(timer.isActive).toBe(false);
      expect(timer.endTime).toBeDefined();
      expect(timer.totalTime).toBe(1800);

      // Redis 상태 확인
      await new Promise(resolve => setTimeout(resolve, 500));
      await activeTimerManager.removeActiveTimer(userId);
      const activeTimer = await activeTimerManager.getActiveTimer(userId);
      expect(activeTimer).toBeNull();

      // 목표 상태 확인
      const [goal] = await db
        .select()
        .from(goals)
        .where(eq(goals.id, studyLogId))
        .limit(1);

      const taskList = await db
        .select()
        .from(tasks)
        .where(eq(tasks.goalId, studyLogId));

      expect(taskList.map(t => t.content)).toEqual(['백준 3문제', '리트코드 2문제']);

      // 회고 상태 확인
      const [review] = await db
        .select()
        .from(studyReviews)
        .where(eq(studyReviews.timerId, timerId))
        .limit(1);

      expect(review).toBeDefined();
      expect(review.content).toBe(stopPayload.review);
    });

    it('학습 회고가 없으면 에러가 발생한다', async () => {
      const response = await app.inject({
        method: 'POST',
        url: `/api/timers/${timerId}/stop`,
        headers: { authorization: `Bearer ${accessToken}` },
        payload: {
          splitTimes: [{ date: new Date().toISOString(), timeSpent: 1800 }],
          tasks: [
            { content: '백준 3문제', isCompleted: true },
            { content: '리트코드 2문제', isCompleted: false }
          ]
        }
      });

      expect(response.statusCode).toBe(400);
    });

    it('학습 회고가 15자 미만이면 에러가 발생한다', async () => {
      const response = await app.inject({
        method: 'POST',
        url: `/api/timers/${timerId}/stop`,
        headers: { authorization: `Bearer ${accessToken}` },
        payload: {
          splitTimes: [{ date: new Date().toISOString(), timeSpent: 1800 }],
          review: '짧은 회고',
          tasks: [
            { content: '백준 3문제', isCompleted: true },
            { content: '리트코드 2문제', isCompleted: false }
          ]
        }
      });

      expect(response.statusCode).toBe(400);
    });
  });

  describe('DELETE /api/timers/:timerId', () => {
    let timerId: string;
    let studyLogId: string;

    beforeEach(async () => {
      const timerInfo = await startTimer();
      timerId = timerInfo.timerId;
      studyLogId = timerInfo.studyLogId;
      await activeTimerManager.setActiveTimer(userId, timerId);
    });

    it('타이머와 관련된 모든 데이터를 삭제할 수 있다', async () => {
      const response = await app.inject({
        method: 'DELETE',
        url: `/api/timers/${timerId}`,
        headers: { authorization: `Bearer ${accessToken}` }
      });

      const body = JSON.parse(response.body);

      expect(response.statusCode).toBe(200);
      expect(body.message).toBe(TIMER_MESSAGES.SUCCESS.DELETED); // '타이머가 초기화되었습니다.'

      // 타이머가 삭제되었는지 확인
      const [timer] = await db
        .select()
        .from(timers)
        .where(eq(timers.id, timerId))
        .limit(1);
      expect(timer).toBeUndefined();

      // 목표가 삭제되었는지 확인
      const [goal] = await db
        .select()
        .from(goals)
        .where(eq(goals.id, studyLogId))
        .limit(1);
      expect(goal).toBeUndefined();

      // 할 일이 삭제되었는지 확인
      const taskList = await db
        .select()
        .from(tasks)
        .where(eq(tasks.goalId, studyLogId));
      expect(taskList.length).toBe(0);

      // Redis에서 타이머가 제거되었는지 확인
      const activeTimer = await activeTimerManager.getActiveTimer(userId);
      expect(activeTimer).toBeNull();
    });

    it('존재하지 않는 타이머를 삭제하려고 하면 에러가 발생한다', async () => {
      const response = await app.inject({
        method: 'DELETE',
        url: '/api/timers/00000000-0000-0000-0000-000000000000',
        headers: { authorization: `Bearer ${accessToken}` }
      });

      const body = JSON.parse(response.body);

      expect(response.statusCode).toBe(400);
      expect(body.error.message).toBe(TIMER_MESSAGES.ERROR.TIMER_NOT_FOUND);
    });

    it('다른 사용자의 타이머는 삭제할 수 없다', async () => {
      // 다른 사용자 생성
      const otherUser = await db.insert(users).values({
        email: 'other@example.com',
        password: await hashPassword('password123!'),
        nickname: '다른사용자'
      }).returning();

      // 다른 사용자로 로그인
      const loginResponse = await app.inject({
        method: 'POST',
        url: '/api/auth/login',
        payload: {
          email: 'other@example.com',
          password: 'password123!'
        }
      });
      const otherAccessToken = JSON.parse(loginResponse.body).accessToken;

      // 다른 사용자의 토큰으로 삭제 시도
      const response = await app.inject({
        method: 'DELETE',
        url: `/api/timers/${timerId}`,
        headers: { authorization: `Bearer ${otherAccessToken}` }
      });

      const body = JSON.parse(response.body);

      expect(response.statusCode).toBe(400);
      expect(body.error.message).toBe(TIMER_MESSAGES.ERROR.TIMER_NOT_FOUND);

      // 원래 타이머가 여전히 존재하는지 확인
      const [timer] = await db
        .select()
        .from(timers)
        .where(eq(timers.id, timerId))
        .limit(1);
      expect(timer).toBeDefined();

      // 테스트 정리
      await db.delete(users).where(eq(users.id, otherUser[0].id));
    });
  });

  describe('GET /api/timers', () => {
    it('활성화된 타이머 정보를 조회할 수 있다', async () => {
      const { timerId, studyLogId } = await startTimer();
      await activeTimerManager.setActiveTimer(userId, timerId);

      const response = await app.inject({
        method: 'GET',
        url: '/api/timers',
        headers: { authorization: `Bearer ${accessToken}` }
      });

      const body = JSON.parse(response.body);

      expect(response.statusCode).toBe(200);
      expect(body.timerId).toBe(timerId);
      expect(body.studyLogId).toBe(studyLogId);
      expect(body.splitTimes).toEqual([]);
      expect(body.startTime).toBeDefined();
      expect(new Date(body.startTime)).toBeInstanceOf(Date);
    });

    it('활성화된 타이머가 없으면 404를 반환한다', async () => {
      const response = await app.inject({
        method: 'GET',
        url: '/api/timers',
        headers: { authorization: `Bearer ${accessToken}` }
      });

      const body = JSON.parse(response.body);

      expect(response.statusCode).toBe(404);
      expect(body.error.message).toBe(TIMER_MESSAGES.ERROR.NO_ACTIVE_TIMER);
    });

    it('인증되지 않은 요청은 401을 반환한다', async () => {
      const response = await app.inject({
        method: 'GET',
        url: '/api/timers'
      });

      expect(response.statusCode).toBe(401);
    });
  });

  describe('PUT /api/timers/:timerId', () => {
    let timerId: string;

    beforeEach(async () => {
      const timerInfo = await startTimer();
      timerId = timerInfo.timerId;
      await activeTimerManager.setActiveTimer(userId, timerId);
    });

    it('진행 중인 타이머의 시간을 업데이트할 수 있다', async () => {
      const splitTimes = [
        { date: new Date().toISOString(), timeSpent: 600 }
      ];

      const response = await app.inject({
        method: 'PUT',
        url: `/api/timers/${timerId}`,
        headers: { authorization: `Bearer ${accessToken}` },
        payload: { splitTimes }
      });

      const body = JSON.parse(response.body);

      expect(response.statusCode).toBe(200);
      expect(body.message).toBe(TIMER_MESSAGES.SUCCESS.UPDATED);
      expect(body.startTime).toBeDefined();
      expect(new Date(body.startTime)).toBeInstanceOf(Date);
      expect(body.splitTimes).toEqual(splitTimes);
      expect(body.lastUpdateTime).toBeDefined();

      // DB에 splitTimes가 저장되었는지 확인
      const [updatedTimer] = await db
        .select()
        .from(timers)
        .where(eq(timers.id, timerId))
        .limit(1);

      expect(updatedTimer.splitTimes).toEqual(splitTimes);
    });

    it('자정을 넘어가는 splitTimes를 저장할 수 있다', async () => {
      const splitTimes = [
        { date: '2024-10-08T15:00:00.000Z', timeSpent: 300 },
        { date: '2024-10-09T15:00:00.000Z', timeSpent: 300 }
      ];

      const response = await app.inject({
        method: 'PUT',
        url: `/api/timers/${timerId}`,
        headers: { authorization: `Bearer ${accessToken}` },
        payload: { splitTimes }
      });

      const body = JSON.parse(response.body);

      expect(response.statusCode).toBe(200);
      expect(body.splitTimes).toEqual(splitTimes);
    });

    it('splitTimes가 없으면 에러가 발생한다', async () => {
      const response = await app.inject({
        method: 'PUT',
        url: `/api/timers/${timerId}`,
        headers: { authorization: `Bearer ${accessToken}` },
        payload: {}
      });

      expect(response.statusCode).toBe(400);
    });

    it('timeSpent가 음수면 에러가 발생한다', async () => {
      const response = await app.inject({
        method: 'PUT',
        url: `/api/timers/${timerId}`,
        headers: { authorization: `Bearer ${accessToken}` },
        payload: {
          splitTimes: [
            { date: new Date().toISOString(), timeSpent: -100 }
          ]
        }
      });

      expect(response.statusCode).toBe(400);
    });
  });
}); 