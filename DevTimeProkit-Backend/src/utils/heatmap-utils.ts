import { db } from '../config/database';
import { studyHeatmap } from '../db/schema/study-heatmap';
import { eq, and } from 'drizzle-orm';
import { redis } from '../config/redis';

export async function updateHeatmapData(
  userId: string,
  splitTimes: Array<{ date: string; timeSpent: number }>
) {
  // 초 단위를 시간 단위로 변환 (DB에는 초 단위로 저장)
  for (const { date, timeSpent } of splitTimes) {
    const secondsSpent = timeSpent / 1000;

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
          timeSpent: (Number(existingRecord.timeSpent) + secondsSpent).toString(),
          updatedAt: new Date()
        })
        .where(eq(studyHeatmap.id, existingRecord.id));
    } else {
      await db
        .insert(studyHeatmap)
        .values({
          userId,
          date: new Date(date),
          timeSpent: secondsSpent.toString()
        });
    }
  }

  // Redis 캐시 무효화
  try {
    await redis.del(`heatmap:past:${userId}`);
  } catch (error) {
    console.error('히트맵 캐시 무효화 실패:', error);
  }
}

export async function deductHeatmapData(
  userId: string,
  splitTimes: Array<{ date: string; timeSpent: number }>
) {
  // DB의 초 단위 데이터를 복원하기 위해 /1000 계산
  for (const { date, timeSpent } of splitTimes) {
    const secondsToDeduct = timeSpent / 1000;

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
      const currentSpent = Number(existingRecord.timeSpent);
      const newSpent = Math.max(0, currentSpent - secondsToDeduct);

      // 시간이 0이 되면 레코드를 삭제하는 것이 깔끔할 수 있으나, 
      // 0초 기록으로 남겨두는 정책을 유지 (update)
      await db
        .update(studyHeatmap)
        .set({
          timeSpent: newSpent.toString(),
          updatedAt: new Date()
        })
        .where(eq(studyHeatmap.id, existingRecord.id));
    }
  }

  // Redis 캐시 무효화
  try {
    await redis.del(`heatmap:past:${userId}`);
  } catch (error) {
    console.error('히트맵 캐시 무효화 실패:', error);
  }
} 