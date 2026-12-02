import { FastifyInstance } from 'fastify';
import { db } from '../../config/database';
import { timers } from '../../db/schema/timers';
import { goals } from '../../db/schema/goals';
import { tasks } from '../../db/schema/tasks';
import { eq, and } from 'drizzle-orm';
import { StartTimerSchema, StopTimerSchema, UpdateTimerSchema, GetActiveTimerSchema, DeleteTimerSchema } from './timer.schema';
import { JWTPayload } from '../../types/auth';
import { TIMER_MESSAGES, REVIEW_MESSAGES } from '../../constants/error-messages';
import { ValidationError } from '../../utils/custom-errors';
import { findActiveTimer, calculateTotalTime } from '../../utils/timer-utils';
import { updateHeatmapData, deductHeatmapData } from '../../utils/heatmap-utils';
import { studyReviews } from '../../db/schema/study-reviews';
import { activeTimerManager, timerCache, redisTimer, TIMER_EXPIRATION_MINUTES } from '../../config/redis';
import crypto from 'crypto';

interface TimerStartRequest {
  todayGoal: string;
  tasks?: string[];
}

export async function timerRoutes(server: FastifyInstance) {
  // 활성화된 타이머 조회
  server.get('/api/timers', {
    schema: GetActiveTimerSchema,
    preValidation: async (request, reply) => {
      await server.authenticate(request, reply);
    }
  }, async (request, reply) => {
    const { id: userId } = request.user as JWTPayload;

    try {
      const activeTimer = await findActiveTimer(userId);

      if (!activeTimer) {
        return reply.status(404).send({
          error: {
            message: TIMER_MESSAGES.ERROR.NO_ACTIVE_TIMER
          }
        });
      }

      return reply.status(200).send({
        timerId: activeTimer.id,
        studyLogId: activeTimer.goalId,
        splitTimes: activeTimer.splitTimes || [],
        startTime: activeTimer.startTime,
        lastUpdateTime: activeTimer.lastUpdateTime
      });
    } catch (error) {
      console.error('활성 타이머 조회 중 에러:', error);
      return reply.status(404).send({
        error: {
          message: TIMER_MESSAGES.ERROR.NO_ACTIVE_TIMER
        }
      });
    }
  });

  // 타이머 시작 (+ 공부 목표 생성)
  server.post('/api/timers', {
    schema: StartTimerSchema,
    preValidation: async (request, reply) => {
      await server.authenticate(request, reply);
    }
  }, async (request, reply) => {
    const { todayGoal, tasks: taskList = [] } = request.body as TimerStartRequest;
    const { id: userId } = request.user as JWTPayload;

    try {
      // 1. 락 획득 시도
      const lockAcquired = await activeTimerManager.acquireLock(userId);
      if (!lockAcquired) {
        throw new ValidationError(TIMER_MESSAGES.ERROR.TIMER_OPERATION_IN_PROGRESS);
      }

      try {
        // 2. 활성화된 타이머 확인 (Redis → DB 폴백)
        const existingTimer = await findActiveTimer(userId);
        if (existingTimer) {
          return reply.status(409).send({
            error: {
              message: TIMER_MESSAGES.ERROR.TIMER_ALREADY_RUNNING
            },
            data: {
              timerId: existingTimer.id
            }
          });
        }

        // 3. Redis에 임시 상태 저장
        const timerId = crypto.randomUUID();
        const now = new Date();
        const temporaryTimer = {
          id: timerId,
          userId,
          startTime: now,
          lastUpdateTime: now,
          isActive: true
        };

        await Promise.all([
          activeTimerManager.setActiveTimer(userId, timerId),
          timerCache.setTimer(timerId, temporaryTimer),
          redisTimer.setExpiration(timerId, TIMER_EXPIRATION_MINUTES)
        ]);

        try {
          // 4. DB에 영구 저장
          const result = await db.transaction(async (tx) => {
            // 목표 생성
            const [newGoal] = await tx
              .insert(goals)
              .values({
                userId,
                title: todayGoal
              })
              .returning();

            // 할 일 목록 생성
            if (taskList && taskList.length > 0) {
              await tx
                .insert(tasks)
                .values(
                  taskList.map(task => ({
                    goalId: newGoal.id,
                    content: task,
                    isCompleted: false
                  }))
                );
            }

            // 타이머 생성
            const [newTimer] = await tx
              .insert(timers)
              .values({
                id: timerId,
                userId,
                goalId: newGoal.id,
                startTime: now,
                lastUpdateTime: now
              })
              .returning();

            return { goal: newGoal, timer: newTimer };
          });

          // 5. 캐시 업데이트
          await timerCache.setTimer(timerId, {
            ...temporaryTimer,
            goalId: result.goal.id
          });

          return reply.status(201).send({
            message: TIMER_MESSAGES.SUCCESS.STARTED,
            studyLogId: result.goal.id,
            timerId: result.timer.id,
            startTime: result.timer.startTime
          });

        } catch (error) {
          // DB 저장 실패 시 Redis 데이터 정리
          await Promise.all([
            activeTimerManager.removeActiveTimer(userId),
            timerCache.invalidate(timerId),
            redisTimer.clearExpiration(timerId)
          ]);
          throw error;
        }

      } finally {
        // 락 해제
        await activeTimerManager.releaseLock(userId);
      }

    } catch (error) {
      if (error instanceof ValidationError) {
        throw error;
      }
      console.error('타이머 시작 중 에러:', error);
      throw new ValidationError(TIMER_MESSAGES.ERROR.TIMER_START_FAILED);
    }
  });

  // 타이머 업데이트 (10분마다)
  server.put('/api/timers/:timerId', {
    schema: UpdateTimerSchema,
    preValidation: async (request, reply) => {
      await server.authenticate(request, reply);
    }
  }, async (request, reply) => {
    const { id: userId } = request.user as JWTPayload;
    const { timerId } = request.params as { timerId: string };
    const { splitTimes } = request.body as { splitTimes: Array<{ date: string; timeSpent: number }> };

    const [timer] = await db
      .select()
      .from(timers)
      .where(
        and(
          eq(timers.id, timerId),
          eq(timers.userId, userId),
          eq(timers.isActive, true)
        )
      )
      .limit(1);

    if (!timer) {
      throw new ValidationError(TIMER_MESSAGES.ERROR.NO_ACTIVE_TIMER);
    }

    // 타이머 업데이트 (splitTimes 저장)
    const now = new Date();
    await db
      .update(timers)
      .set({
        splitTimes: splitTimes,
        lastUpdateTime: now,
        updatedAt: now
      })
      .where(eq(timers.id, timerId));

    const updatedTimerData = {
      ...timer,
      splitTimes,
      lastUpdateTime: now,
      isActive: true
    };

    await Promise.all([
      timerCache.setTimer(timerId, updatedTimerData),
      activeTimerManager.setActiveTimer(userId, timerId)
    ]);

    // 저장된 splitTimes와 함께 반환 (비정상 종료 후 복구용)
    return reply.send({
      message: TIMER_MESSAGES.SUCCESS.UPDATED,
      startTime: timer.startTime,
      splitTimes: splitTimes,
      lastUpdateTime: now
    });
  });

  // 타이머 종료
  server.post('/api/timers/:timerId/stop', {
    schema: StopTimerSchema,
    preValidation: async (request, reply) => {
      await server.authenticate(request, reply);
    }
  }, async (request, reply) => {
    const { timerId } = request.params as { timerId: string };
    const { splitTimes, review, tasks: taskList } = request.body as {
      splitTimes: Array<{ date: string; timeSpent: number }>;
      review?: string;
      tasks: Array<{ content: string; isCompleted: boolean }>;
    };
    const { id: userId } = request.user as JWTPayload;

    const activeTimer = await findActiveTimer(userId, timerId);
    if (!activeTimer) {
      throw new ValidationError(TIMER_MESSAGES.ERROR.NO_ACTIVE_TIMER);
    }

    // splitTimes에 포함된 날짜/시간이 타이머 시작~종료(now) 범위를 벗어나면 에러
    if (Array.isArray(splitTimes) && splitTimes.length > 0) {
      const startTime = new Date(activeTimer.startTime);
      const endTime = new Date();
      // ms 단위로 실제 타이머가 진행된 시간과 splitTimes의 timeSpent 합을 비교
      const maxDurationMs = endTime.getTime() - startTime.getTime();
      console.log('startTime', activeTimer.startTime, 'now', new Date());
      const totalDurationMs = calculateTotalTime(splitTimes);
      const hasInvalidDate = splitTimes.some(({ date }) => {
        const splitDate = new Date(date);
        return (
          isNaN(splitDate.getTime()) ||
          splitDate < startTime ||

          splitDate > endTime
        );
      });

      if (hasInvalidDate || totalDurationMs > maxDurationMs) {
        throw new ValidationError(TIMER_MESSAGES.ERROR.INVALID_SPLIT_TIME);
      }
    }

    // 회고 유효성 검사
    if (!review) {
      throw new ValidationError(REVIEW_MESSAGES.ERROR.REVIEW_REQUIRED);
    }

    if (review.length < 15) {
      throw new ValidationError(REVIEW_MESSAGES.ERROR.REVIEW_TOO_SHORT);
    }

    const totalTime = calculateTotalTime(splitTimes);

    // 트랜잭션으로 처리
    const result = await db.transaction(async (tx) => {
      const [updatedTimer] = await tx
        .update(timers)
        .set({
          isActive: false,
          endTime: new Date(),
          splitTimes,
          totalTime: totalTime
        })
        .where(eq(timers.id, timerId))
        .returning();

      // 기존 할 일 항목 완전 삭제
      await tx
        .delete(tasks)
        .where(eq(tasks.goalId, updatedTimer.goalId));

      // 새로운 할 일 항목 추가 (내용과 완료 상태 모두 포함)
      for (const task of taskList) {
        await tx
          .insert(tasks)
          .values({
            goalId: updatedTimer.goalId,
            content: task.content,
            isCompleted: task.isCompleted
          });
      }

      // 학습 회고 저장
      await tx
        .insert(studyReviews)
        .values({
          timerId,
          content: review
        });

      await updateHeatmapData(userId, splitTimes);

      return updatedTimer;
    });

    // Redis에서 타이머 정보 제거
    await Promise.all([
      activeTimerManager.removeActiveTimer(userId),
      timerCache.invalidate(timerId),
      redisTimer.clearExpiration(timerId)
    ]);

    return reply.status(200).send({
      message: TIMER_MESSAGES.SUCCESS.STOPPED,
      totalTime: result.totalTime,
      endTime: result.endTime
    });
  });

  // 타이머 삭제/초기화
  server.delete('/api/timers/:timerId', {
    schema: DeleteTimerSchema,
    preValidation: async (request, reply) => {
      await server.authenticate(request, reply);
    }
  }, async (request, reply) => {
    const { timerId } = request.params as { timerId: string };
    const { id: userId } = request.user as JWTPayload;

    // 타이머 존재 및 소유권 확인
    const [timer] = await db
      .select()
      .from(timers)
      .where(
        and(
          eq(timers.id, timerId),
          eq(timers.userId, userId)
        )
      )
      .limit(1);

    if (!timer) {
      throw new ValidationError(TIMER_MESSAGES.ERROR.TIMER_NOT_FOUND);
    }

    // 트랜잭션으로 관련 데이터 모두 삭제
    await db.transaction(async (tx) => {
      // 1. 학습 회고 삭제 (있는 경우)
      await tx
        .delete(studyReviews)
        .where(eq(studyReviews.timerId, timerId));

      // 2. 목표와 연관된 할 일 삭제
      if (timer.goalId) {
        await tx
          .delete(tasks)
          .where(eq(tasks.goalId, timer.goalId));

        // 3. 목표 삭제
        await tx
          .delete(goals)
          .where(eq(goals.id, timer.goalId));
      }

      // 4. 타이머 삭제
      await tx
        .delete(timers)
        .where(eq(timers.id, timerId));

      // 5. 히트맵 데이터 차감
      if (timer.splitTimes && Array.isArray(timer.splitTimes) && timer.splitTimes.length > 0) {
        await deductHeatmapData(userId, timer.splitTimes as Array<{ date: string; timeSpent: number }>);
      }
    });

    // Redis에서 타이머 정보 제거
    await Promise.all([
      activeTimerManager.removeActiveTimer(userId),
      timerCache.invalidate(timerId),
      redisTimer.clearExpiration(timerId)
    ]);

    return reply.status(200).send({
      message: TIMER_MESSAGES.SUCCESS.DELETED
    });
  });
}
