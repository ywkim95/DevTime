import { FastifyInstance } from 'fastify';
import { db } from '../../config/database';
import { goals } from '../../db/schema/goals';
import { tasks } from '../../db/schema/tasks';
import { timers } from '../../db/schema/timers';
import { studyReviews } from '../../db/schema/study-reviews';
import { and, eq, desc, sql, count } from 'drizzle-orm';
import { JWTPayload } from '../../types/auth';
import { ErrorType, createError } from '../../types/error';
import { formatDate } from '../../utils/date-utils';
import {
  GetStudyLogsSchema,
  GetStudyLogDetailSchema,
  DeleteStudyLogSchema
} from './study-log.schema';

export async function studyLogRoutes(server: FastifyInstance) {
  // 학습 기록 목록 조회
  server.get('/api/study-logs', {
    schema: GetStudyLogsSchema,
    preValidation: async (request, reply) => {
      await server.authenticate(request, reply);
    }
  }, async (request, reply) => {
    const { id: userId } = request.user as JWTPayload;
    const { page = 1, limit = 10, date } = request.query as { page?: number; limit?: number; date?: string };

    // 기본 쿼리 조건 (활성화된 타이머 제외)
    const whereConditions = [
      eq(goals.userId, userId),
      eq(timers.isActive, false)
    ];

    // 날짜 필터 추가
    if (date) {
      whereConditions.push(eq(sql`DATE(${timers.startTime})`, date));
    }

    // 전체 아이템 수 조회
    const [{ total }] = await db
      .select({ total: count() })
      .from(goals)
      .innerJoin(timers, eq(goals.id, timers.goalId))
      .where(and(...whereConditions));

    // 페이지네이션 계산
    const totalPages = Math.ceil(total / limit);
    const offset = (page - 1) * limit;

    // 목표 목록 조회
    const dailyGoals = await db
      .select({
        id: goals.id,
        date: timers.startTime,
        todayGoal: goals.title,
        studyTime: timers.totalTime,
        totalTasks: sql<number>`COUNT(${tasks.id})`.as('totalTasks'),
        incompleteTasks: sql<number>`SUM(CASE WHEN ${tasks.isCompleted} = false THEN 1 ELSE 0 END)`.as('incompleteTasks')
      })
      .from(goals)
      .innerJoin(timers, eq(goals.id, timers.goalId))
      .leftJoin(tasks, eq(goals.id, tasks.goalId))
      .where(and(...whereConditions))
      .groupBy(goals.id, timers.startTime, goals.title, timers.totalTime)
      .orderBy(desc(timers.startTime))
      .limit(limit)
      .offset(offset);

    // 응답 데이터 가공
    const formattedStudyLogs = dailyGoals.map(studyLog => ({
      ...studyLog,
      date: formatDate(studyLog.date),
      completionRate: studyLog.totalTasks > 0
        ? Math.round(((studyLog.totalTasks - studyLog.incompleteTasks) / studyLog.totalTasks) * 100)
        : 0
    }));

    return reply.send({
      success: true,
      data: {
        studyLogs: formattedStudyLogs,
        pagination: {
          currentPage: page,
          totalPages,
          totalItems: total,
          hasNext: page < totalPages,
          hasPrev: page > 1
        }
      }
    });
  });

  // 학습 기록 상세 조회
  server.get('/api/study-logs/:studyLogId', {
    schema: GetStudyLogDetailSchema,
    preValidation: async (request, reply) => {
      await server.authenticate(request, reply);
    }
  }, async (request, reply) => {
    const { id: userId } = request.user as JWTPayload;
    const { studyLogId: goalId } = request.params as { studyLogId: string };

    // 목표 상세 정보 조회
    const [goalDetail] = await db
      .select({
        id: goals.id,
        date: timers.startTime,
        todayGoal: goals.title,
        studyTime: timers.totalTime,
        review: studyReviews.content
      })
      .from(goals)
      .innerJoin(timers, eq(goals.id, timers.goalId))
      .leftJoin(studyReviews, eq(timers.id, studyReviews.timerId))
      .where(
        and(
          eq(goals.id, goalId),
          eq(goals.userId, userId)
        )
      );

    if (!goalDetail) {
      throw createError(
        ErrorType.NOT_FOUND,
        { goalId },
        '해당 목표를 찾을 수 없습니다.'
      );
    }

    // 할 일 목록 조회
    const taskList = await db
      .select({
        id: tasks.id,
        content: tasks.content,
        isCompleted: tasks.isCompleted
      })
      .from(tasks)
      .where(eq(tasks.goalId, goalId));

    // 달성률 계산
    const completionRate = taskList.length > 0
      ? Math.round((taskList.filter(task => task.isCompleted).length / taskList.length) * 100)
      : 0;

    return reply.send({
      success: true,
      data: {
        ...goalDetail,
        date: formatDate(goalDetail.date),
        tasks: taskList,
        completionRate
      }
    });
  });

  // 학습 기록 삭제
  server.delete('/api/study-logs/:studyLogId', {
    schema: DeleteStudyLogSchema,
    preValidation: async (request, reply) => {
      await server.authenticate(request, reply);
    }
  }, async (request, reply) => {
    const { id: userId } = request.user as JWTPayload;
    const { studyLogId: goalId } = request.params as { studyLogId: string };

    // 목표 존재 여부 및 소유권 확인
    const [goal] = await db
      .select({
        id: goals.id
      })
      .from(goals)
      .where(
        and(
          eq(goals.id, goalId),
          eq(goals.userId, userId)
        )
      );

    if (!goal) {
      throw createError(
        ErrorType.NOT_FOUND,
        { goalId },
        '해당 목표를 찾을 수 없습니다.'
      );
    }

    // 관련 데이터 삭제 (외래 키 제약조건 순서 고려)
    await db.transaction(async (tx) => {
      // 1. 학습 회고 삭제
      await tx
        .delete(studyReviews)
        .where(
          eq(studyReviews.timerId,
            db
              .select({ id: timers.id })
              .from(timers)
              .where(eq(timers.goalId, goalId))
              .limit(1)
          )
        );

      // 2. 할 일 목록 삭제
      await tx
        .delete(tasks)
        .where(eq(tasks.goalId, goalId));

      // 3. 타이머 삭제
      await tx
        .delete(timers)
        .where(eq(timers.goalId, goalId));

      // 4. 목표 삭제
      await tx
        .delete(goals)
        .where(eq(goals.id, goalId));
    });

    return reply.send({
      success: true,
      message: '목표가 성공적으로 삭제되었습니다.'
    });
  });
}

