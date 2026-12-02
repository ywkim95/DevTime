import { FastifyInstance } from 'fastify';
import { db } from '../../config/database';
import { tasks } from '../../db/schema/tasks';
import { goals } from '../../db/schema/goals';
import { timers } from '../../db/schema/timers';
import { ValidationError } from '../../utils/custom-errors';
import { UpdateTasksSchema } from './task.schema';
import { JWTPayload } from '../../types/auth';
import { TASK_MESSAGES } from '../../constants/error-messages';
import { eq, and } from 'drizzle-orm';

export async function taskRoutes(server: FastifyInstance) {
  // 타이머 진행 중 할 일 목록 업데이트
  server.put('/api/:studyLogId/tasks', {
    schema: UpdateTasksSchema,
    preValidation: async (request, reply) => {
      await server.authenticate(request, reply);
    }
  }, async (request, reply) => {
    const { id: userId } = request.user as JWTPayload;
    const { studyLogId } = request.params as { studyLogId: string };
    const { tasks: updatedTasks } = request.body as {
      tasks: Array<{ content: string; isCompleted: boolean }>;
    };

    // 1. 목표 존재 여부와 접근 권한 확인
    const [goal] = await db
      .select()
      .from(goals)
      .where(
        and(
          eq(goals.id, studyLogId),
          eq(goals.userId, userId)
        )
      )
      .limit(1);

    if (!goal) {
      throw new ValidationError(TASK_MESSAGES.ERROR.GOAL_NOT_FOUND, 404);
    }

    // 2. 활성화된 타이머가 있는지 확인
    const [activeTimer] = await db
      .select()
      .from(timers)
      .where(
        and(
          eq(timers.goalId, studyLogId),
          eq(timers.userId, userId),
          eq(timers.isActive, true)
        )
      )
      .limit(1);

    if (!activeTimer) {
      throw new ValidationError(TASK_MESSAGES.ERROR.NO_ACTIVE_TIMER, 400);
    }

    // 3. 할 일 내용 유효성 검사 (스키마에서 검증되지만 추가 확인)
    for (const task of updatedTasks) {
      if (!task.content || task.content.trim().length === 0) {
        throw new ValidationError(TASK_MESSAGES.ERROR.TASK_REQUIRED, 400);
      }
      if (task.content.length > 30) {
        throw new ValidationError(TASK_MESSAGES.ERROR.TASK_TOO_LONG, 400);
      }
    }

    // 4. 트랜잭션으로 기존 할 일 삭제 후 새로 생성
    await db.transaction(async (tx) => {
      // 기존 할 일 모두 삭제
      await tx
        .delete(tasks)
        .where(eq(tasks.goalId, studyLogId));

      // 새로운 할 일 목록 추가
      if (updatedTasks.length > 0) {
        await tx
          .insert(tasks)
          .values(
            updatedTasks.map(task => ({
              goalId: studyLogId,
              content: task.content,
              isCompleted: task.isCompleted
            }))
          );
      }
    });

    return reply.status(200).send({
      success: true,
      message: TASK_MESSAGES.SUCCESS.UPDATED
    });
  });
}
