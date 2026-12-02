import { FastifyInstance } from 'fastify';
import { db } from '../../config/database';
import { timers } from '../../db/schema/timers';
import { goals } from '../../db/schema/goals';
import { tasks } from '../../db/schema/tasks';
import { studyReviews } from '../../db/schema/timers';
import { and, eq, sql, count, desc, isNull } from 'drizzle-orm';
import { GetStudyStatsSchema } from './stats.schema';
import { JWTPayload } from '../../types/auth';

type WeekdayStats = {
  [key in 'Monday' | 'Tuesday' | 'Wednesday' | 'Thursday' | 'Friday' | 'Saturday' | 'Sunday']: {
    total: number;
    count: number;
  };
};

export async function statsRoutes(server: FastifyInstance) {
  // 사용자의 공부 기록 통계 조회
  server.get('/api/stats', {
    schema: GetStudyStatsSchema,
    preValidation: async (request, reply) => {
      await server.authenticate(request, reply);
    }
  }, async (request, reply) => {
    const { id: userId } = request.user as JWTPayload;

    // 1. 완료된 타이머 조회 (학습 회고가 있는 타이머)
    const completedTimers = await db
      .select({
        timerId: timers.id,
        startTime: timers.startTime,
        endTime: timers.endTime,
        totalTime: timers.totalTime,
        splitTimes: timers.splitTimes,
        goalId: timers.goalId
      })
      .from(timers)
      .innerJoin(studyReviews, eq(timers.id, studyReviews.timerId))
      .where(
        and(
          eq(timers.userId, userId),
          eq(timers.isActive, false)
        )
      );

    if (completedTimers.length === 0) {
      // 통계 데이터가 없는 경우 기본값 반환
      return reply.send({
        consecutiveDays: 0,
        totalStudyTime: 0,
        averageDailyStudyTime: 0,
        taskCompletionRate: 0,
        weekdayStudyTime: {
          Monday: 0,
          Tuesday: 0,
          Wednesday: 0,
          Thursday: 0,
          Friday: 0,
          Saturday: 0,
          Sunday: 0
        }
      });
    }

    // 2. 총 공부 시간 계산
    const totalStudyTime = completedTimers.reduce((total, timer) => total + timer.totalTime, 0);

    // 3. 날짜별 공부 데이터 구성
    const studyDayMap = new Map();

    // 각 타이머의 분할 시간을 날짜별로 처리
    completedTimers.forEach(timer => {
      // JSON 파싱 (splitTimes는 문자열로 저장될 수 있음)
      const splitTimes = typeof timer.splitTimes === 'string'
        ? JSON.parse(timer.splitTimes)
        : timer.splitTimes;

      // 각 split_time을 날짜별로 처리
      splitTimes.forEach((split: { date: string, timeSpent: number }) => {
        const dateStr = new Date(split.date).toISOString().split('T')[0];

        if (!studyDayMap.has(dateStr)) {
          studyDayMap.set(dateStr, { total: 0, count: 0 });
        }

        const dayData = studyDayMap.get(dateStr);
        dayData.total += split.timeSpent;
        dayData.count += 1;
      });
    });

    // 날짜 목록을 정렬 (최신 순)
    const sortedDates = Array.from(studyDayMap.keys()).sort().reverse();

    // 4. 연속 공부 일수 계산
    let consecutiveDays = 0;
    let previousDate: Date | null = null;

    for (const dateStr of sortedDates) {
      const currentDate = new Date(dateStr);

      if (previousDate === null) {
        consecutiveDays = 1;
        previousDate = currentDate;
        continue;
      }

      // 이전 날짜와 1일 차이나는지 확인
      const diffTime = previousDate.getTime() - currentDate.getTime();
      const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

      if (diffDays === 1) {
        consecutiveDays += 1;
        previousDate = currentDate;
      } else {
        break;
      }
    }

    // 5. 일 평균 공부 시간 계산
    const totalDays = sortedDates.length;
    const averageDailyStudyTime = totalDays > 0 ? totalStudyTime / totalDays : 0;

    // 6. 요일별 평균 공부 시간 계산
    const weekdayStats: WeekdayStats = {
      Monday: { total: 0, count: 0 },
      Tuesday: { total: 0, count: 0 },
      Wednesday: { total: 0, count: 0 },
      Thursday: { total: 0, count: 0 },
      Friday: { total: 0, count: 0 },
      Saturday: { total: 0, count: 0 },
      Sunday: { total: 0, count: 0 }
    };

    const weekdays = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'] as const;

    // 각 날짜의 공부 시간을 요일별로 집계
    for (const dateStr of studyDayMap.keys()) {
      const date = new Date(dateStr);
      const weekday = weekdays[date.getDay()];
      const studyData = studyDayMap.get(dateStr);

      weekdayStats[weekday].total += studyData.total;
      weekdayStats[weekday].count += 1;
    }

    // 각 요일의 평균 계산
    const weekdayStudyTime = {
      Monday: weekdayStats.Monday.count > 0 ? weekdayStats.Monday.total / weekdayStats.Monday.count : 0,
      Tuesday: weekdayStats.Tuesday.count > 0 ? weekdayStats.Tuesday.total / weekdayStats.Tuesday.count : 0,
      Wednesday: weekdayStats.Wednesday.count > 0 ? weekdayStats.Wednesday.total / weekdayStats.Wednesday.count : 0,
      Thursday: weekdayStats.Thursday.count > 0 ? weekdayStats.Thursday.total / weekdayStats.Thursday.count : 0,
      Friday: weekdayStats.Friday.count > 0 ? weekdayStats.Friday.total / weekdayStats.Friday.count : 0,
      Saturday: weekdayStats.Saturday.count > 0 ? weekdayStats.Saturday.total / weekdayStats.Saturday.count : 0,
      Sunday: weekdayStats.Sunday.count > 0 ? weekdayStats.Sunday.total / weekdayStats.Sunday.count : 0
    };

    // 7. 목표 달성률 계산을 위한 작업 - 모든 할 일 목록 정보 조회
    const goalsData = await db
      .select({
        id: goals.id
      })
      .from(goals)
      .where(eq(goals.userId, userId));

    // 완료된 타이머에 대한 목표 ID 추출
    const completedGoalIds = [...new Set(completedTimers.map(timer => timer.goalId))];

    // 할 일 목록 및 완료된 할 일 수 계산
    let totalTasks = 0;
    let completedTasks = 0;

    for (const goalId of completedGoalIds) {
      // 목표에 연결된 할 일 목록 조회
      const taskList = await db
        .select({
          isCompleted: tasks.isCompleted
        })
        .from(tasks)
        .where(eq(tasks.goalId, goalId));

      if (!taskList.length) continue;

      totalTasks += taskList.length;
      completedTasks += taskList.filter(task => task.isCompleted).length;
    }

    // 목표 달성률 계산 (%)
    const taskCompletionRate = totalTasks > 0 ? (completedTasks / totalTasks) * 100 : 0;

    return reply.send({
      consecutiveDays,
      totalStudyTime,
      averageDailyStudyTime,
      taskCompletionRate,
      weekdayStudyTime
    });
  });
} 