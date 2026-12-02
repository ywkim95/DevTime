import { db } from '../config/database';
import { timers } from '../db/schema/timers';
import { studyHeatmap } from '../db/schema/study-heatmap';
import { eq, and, isNotNull } from 'drizzle-orm';
import { ValidationError } from './custom-errors';
import { TIMER_MESSAGES } from '../constants/error-messages';
import { redisTimer, timerCache, activeTimerManager } from '../config/redis';

// 타이머 만료 이벤트 구독 설정 (Redis 캐시만 정리)
redisTimer.onExpire(async (timerId) => {
  await timerCache.invalidate(timerId);
});

export async function checkTimerStatus(goalId: string) {
  // 한번이라도 종료된 타이머가 있는지 확인
  const [stoppedTimer] = await db
    .select()
    .from(timers)
    .where(
      and(
        eq(timers.goalId, goalId),
        isNotNull(timers.endTime),
        eq(timers.isActive, false)
      )
    )
    .limit(1);

  if (stoppedTimer) {
    throw new ValidationError('이미 완료된 타이머입니다.');
  }
}

export async function updateHeatmapData(
  userId: string,
  splitTimes: Array<{ date: string; time_spent: number }>
) {
  for (const { date, time_spent } of splitTimes) {
    const [existingRecord] = await db
      .select()
      .from(studyHeatmap)
      .where(
        and(
          eq(studyHeatmap.userId, userId),
          eq(studyHeatmap.date, new Date(date))
        )
      )
      .limit(1);

    if (existingRecord) {
      await db
        .update(studyHeatmap)
        .set({
          timeSpent: (Number(existingRecord.timeSpent) + time_spent).toString(),
          updatedAt: new Date()
        })
        .where(eq(studyHeatmap.id, existingRecord.id));
    } else {
      await db
        .insert(studyHeatmap)
        .values({
          userId,
          date: new Date(date),
          timeSpent: time_spent.toString()
        });
    }
  }
}

export async function findActiveTimer(userId: string, timerId?: string) {
  try {
    // 1. Redis에서 활성 타이머 ID 확인
    const activeTimerId = await activeTimerManager.getActiveTimer(userId);

    if (timerId && activeTimerId && timerId !== activeTimerId) {
      throw new ValidationError(TIMER_MESSAGES.ERROR.TIMER_NOT_FOUND);
    }

    const targetTimerId = timerId || activeTimerId;
    if (targetTimerId) {
      // 2. 캐시에서 타이머 정보 확인
      const cachedTimer = await timerCache.getTimer(targetTimerId);
      if (cachedTimer && cachedTimer.isActive) {
        return cachedTimer;
      }
    }

    // 3. DB에서 확인 (보조적)
    const conditions = [
      eq(timers.userId, userId),
      eq(timers.isActive, true)
    ];

    if (timerId) {
      conditions.push(eq(timers.id, timerId));
    }

    const [activeTimer] = await db
      .select()
      .from(timers)
      .where(and(...conditions))
      .limit(1);

    if (activeTimer) {
      // Redis에 없는 활성 타이머가 DB에 있다면
      // Redis에 상태 복구
      await Promise.all([
        activeTimerManager.setActiveTimer(userId, activeTimer.id),
        timerCache.setTimer(activeTimer.id, activeTimer)
      ]);
    }

    return activeTimer;
  } catch (error) {
    if (error instanceof ValidationError) throw error;
    console.error('타이머 조회 중 에러:', error);
    // Redis 에러 시 DB만으로 동작
    const conditions = [
      eq(timers.userId, userId),
      eq(timers.isActive, true)
    ];
    if (timerId) conditions.push(eq(timers.id, timerId));

    const [activeTimer] = await db
      .select()
      .from(timers)
      .where(and(...conditions))
      .limit(1);

    return activeTimer;
  }
}

export function calculateTotalTime(splitTimes: Array<{ timeSpent: number }>) {
  return splitTimes.reduce((sum, { timeSpent }) => sum + timeSpent, 0);
}

/**
 * 사용자의 진행 중인 타이머를 자동 종료 (중복 로그인 시)
 */
export async function stopActiveTimerIfExists(userId: string): Promise<void> {
  const activeTimer = await db
    .select()
    .from(timers)
    .where(
      and(
        eq(timers.userId, userId),
        eq(timers.isActive, true)
      )
    )
    .limit(1);

  if (activeTimer.length > 0) {
    // 진행 중인 타이머 자동 종료 (회고 없이)
    await db
      .update(timers)
      .set({
        isActive: false,
        endTime: new Date(),
        updatedAt: new Date()
      })
      .where(eq(timers.id, activeTimer[0].id));

    // Redis에서도 타이머 제거
    await activeTimerManager.removeActiveTimer(userId);
  }
}