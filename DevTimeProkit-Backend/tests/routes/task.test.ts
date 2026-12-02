import { app } from '../setup';
import { db } from '../../src/config/database';
import { users } from '../../src/db/schema/users';
import { goals } from '../../src/db/schema/goals';
import { tasks } from '../../src/db/schema/tasks';
import { timers } from '../../src/db/schema/timers';
import { hashPassword } from '../../src/utils/password';
import { TASK_MESSAGES } from '../../src/constants/error-messages';
import { eq } from 'drizzle-orm';

describe('Task API 통합 테스트', () => {
  const testUser = {
    email: 'tasktest@example.com',
    password: 'taskTest12!@',
    nickname: '할일테스트유저'
  };

  let accessToken: string;
  let userId: string;
  let goalId: string;
  let timerId: string;

  beforeAll(async () => {
    // 테스트 사용자 생성
    const hashedPassword = await hashPassword(testUser.password);
    const [user] = await db.insert(users).values({
      email: testUser.email,
      password: hashedPassword,
      nickname: testUser.nickname
    }).returning();
    userId = user.id;

    // 로그인하여 토큰 발급
    const response = await app.inject({
      method: 'POST',
      url: '/api/auth/login',
      payload: {
        email: testUser.email,
        password: testUser.password
      }
    });

    const body = JSON.parse(response.payload);
    accessToken = body.accessToken;
  });

  afterAll(async () => {
    await db.delete(tasks);
    await db.delete(timers);
    await db.delete(goals);
    await db.delete(users);
  });

  beforeEach(async () => {
    await db.delete(tasks);
    await db.delete(timers);
    await db.delete(goals);

    // userId가 유효한지 확인 (beforeAll에서 생성한 사용자가 여전히 존재해야 함)
    if (!userId) {
      throw new Error('userId가 설정되지 않았습니다. beforeAll이 제대로 실행되었는지 확인하세요.');
    }

    // 테스트 목표 생성
    const [goal] = await db
      .insert(goals)
      .values({
        userId: userId,
        title: '프로그래밍 공부하기'
      })
      .returning();
    goalId = goal.id;

    // 활성 타이머 생성
    const [timer] = await db
      .insert(timers)
      .values({
        userId,
        goalId,
        startTime: new Date(),
        lastUpdateTime: new Date(),
        isActive: true
      })
      .returning();
    timerId = timer.id;
  });

  describe('PUT /api/:studyLogId/tasks', () => {
    it('타이머 진행 중 할 일 목록을 업데이트할 수 있어야 함', async () => {
      const response = await app.inject({
        method: 'PUT',
        url: `/api/${goalId}/tasks`,
        headers: {
          Authorization: `Bearer ${accessToken}`
        },
        payload: {
          tasks: [
            { content: '백준 3문제', isCompleted: true },
            { content: '프로그래머스 2문제', isCompleted: false }
          ]
        }
      });

      const body = JSON.parse(response.payload);
      expect(response.statusCode).toBe(200);
      expect(body.message).toBe(TASK_MESSAGES.SUCCESS.UPDATED);

      // DB에서 실제로 저장되었는지 확인
      const savedTasks = await db
        .select()
        .from(tasks)
        .where(eq(tasks.goalId, goalId));

      expect(savedTasks).toHaveLength(2);
      expect(savedTasks[0].content).toBe('백준 3문제');
      expect(savedTasks[0].isCompleted).toBe(true);
      expect(savedTasks[1].content).toBe('프로그래머스 2문제');
      expect(savedTasks[1].isCompleted).toBe(false);
    });

    it('빈 배열로 요청하면 모든 할 일이 삭제되어야 함', async () => {
      // 먼저 할 일 생성
      await db.insert(tasks).values([
        { goalId, content: '할일1', isCompleted: false },
        { goalId, content: '할일2', isCompleted: false }
      ]);

      const response = await app.inject({
        method: 'PUT',
        url: `/api/${goalId}/tasks`,
        headers: {
          Authorization: `Bearer ${accessToken}`
        },
        payload: {
          tasks: []
        }
      });

      const body = JSON.parse(response.payload);
      expect(response.statusCode).toBe(200);
      expect(body.message).toBe(TASK_MESSAGES.SUCCESS.UPDATED);

      // DB에서 모두 삭제되었는지 확인
      const savedTasks = await db
        .select()
        .from(tasks)
        .where(eq(tasks.goalId, goalId));

      expect(savedTasks).toHaveLength(0);
    });

    it('기존 할 일을 새로운 목록으로 교체할 수 있어야 함', async () => {
      // 기존 할 일 생성
      await db.insert(tasks).values([
        { goalId, content: '기존할일1', isCompleted: false },
        { goalId, content: '기존할일2', isCompleted: true }
      ]);

      const response = await app.inject({
        method: 'PUT',
        url: `/api/${goalId}/tasks`,
        headers: {
          Authorization: `Bearer ${accessToken}`
        },
        payload: {
          tasks: [
            { content: '새로운할일1', isCompleted: true },
            { content: '새로운할일2', isCompleted: false },
            { content: '새로운할일3', isCompleted: false }
          ]
        }
      });

      const body = JSON.parse(response.payload);
      expect(response.statusCode).toBe(200);

      // DB에서 새로운 목록으로 교체되었는지 확인
      const savedTasks = await db
        .select()
        .from(tasks)
        .where(eq(tasks.goalId, goalId));

      expect(savedTasks).toHaveLength(3);
      expect(savedTasks.map(t => t.content)).toEqual(['새로운할일1', '새로운할일2', '새로운할일3']);
    });

    it('존재하지 않는 goalId로 요청하면 404를 반환해야 함', async () => {
      const response = await app.inject({
        method: 'PUT',
        url: '/api/00000000-0000-0000-0000-000000000000/tasks',
        headers: {
          Authorization: `Bearer ${accessToken}`
        },
        payload: {
          tasks: [{ content: '할일', isCompleted: false }]
        }
      });

      const body = JSON.parse(response.payload);
      expect(response.statusCode).toBe(404);
      expect(body.error.message).toBe(TASK_MESSAGES.ERROR.GOAL_NOT_FOUND);
    });

    it('활성 타이머가 없으면 400을 반환해야 함', async () => {
      // 타이머를 비활성화
      await db
        .update(timers)
        .set({ isActive: false, endTime: new Date() })
        .where(eq(timers.id, timerId));

      const response = await app.inject({
        method: 'PUT',
        url: `/api/${goalId}/tasks`,
        headers: {
          Authorization: `Bearer ${accessToken}`
        },
        payload: {
          tasks: [{ content: '할일', isCompleted: false }]
        }
      });

      const body = JSON.parse(response.payload);
      expect(response.statusCode).toBe(400);
      expect(body.error.message).toBe(TASK_MESSAGES.ERROR.NO_ACTIVE_TIMER);
    });

    it('할 일이 30자를 초과하면 400을 반환해야 함', async () => {
      const longContent = 'a'.repeat(31); // 31자

      const response = await app.inject({
        method: 'PUT',
        url: `/api/${goalId}/tasks`,
        headers: {
          Authorization: `Bearer ${accessToken}`
        },
        payload: {
          tasks: [
            { content: longContent, isCompleted: false }
          ]
        }
      });

      const body = JSON.parse(response.payload);
      expect(response.statusCode).toBe(400);
    });

    it('다른 사용자의 목표에는 접근할 수 없어야 함', async () => {
      // 다른 사용자 생성
      const otherUserPassword = await hashPassword('otherPass12!@');
      const [otherUser] = await db
        .insert(users)
        .values({
          email: 'other@example.com',
          password: otherUserPassword,
          nickname: '다른유저'
        })
        .returning();

      // 다른 사용자로 로그인
      const loginResponse = await app.inject({
        method: 'POST',
        url: '/api/auth/login',
        payload: {
          email: 'other@example.com',
          password: 'otherPass12!@'
        }
      });

      const otherAccessToken = JSON.parse(loginResponse.payload).accessToken;

      const response = await app.inject({
        method: 'PUT',
        url: `/api/${goalId}/tasks`,
        headers: {
          Authorization: `Bearer ${otherAccessToken}`
        },
        payload: {
          tasks: [{ content: '할일', isCompleted: false }]
        }
      });

      const body = JSON.parse(response.payload);
      expect(response.statusCode).toBe(404);
      expect(body.error.message).toBe(TASK_MESSAGES.ERROR.GOAL_NOT_FOUND);
    });

    it('tasks 필드가 없으면 400을 반환해야 함', async () => {
      const response = await app.inject({
        method: 'PUT',
        url: `/api/${goalId}/tasks`,
        headers: {
          Authorization: `Bearer ${accessToken}`
        },
        payload: {}
      });

      expect(response.statusCode).toBe(400);
    });
  });
});
