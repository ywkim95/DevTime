import { FastifyInstance } from 'fastify';
import { db } from '../../config/database';
import { studyHeatmap } from '../../db/schema/study-heatmap';
import { and, eq, between, desc } from 'drizzle-orm';
import { GetHeatmapSchema } from './heatmap.schema';
import { JWTPayload } from '../../types/auth';
import { redis } from '../../config/redis';
import {
  getColorLevel,
  getCurrentDateInTimezone,
  convertToUTC,
  formatDate
} from '../../utils/date-utils';
import { ErrorType, createError, createErrorResponse, AppError } from '../../types/error';

// 기본 타임존 설정 (한국 시간)
const DEFAULT_TIMEZONE = 'Asia/Seoul';

interface HeatmapData {
  date: string;
  studyTimeHours: number;
  colorLevel: number;
  studyTimeFormatted: number;
}

interface HeatmapResponse {
  success: boolean;
  heatmap: HeatmapData[];
}

interface StudyHeatmapRow {
  date: Date;
  timeSpent: string | null;
}

async function getCacheData<T>(server: FastifyInstance, key: string): Promise<T | null> {
  try {
    const cachedData = await redis.get(key);
    if (cachedData) {
      return JSON.parse(cachedData) as T;
    }
    return null;
  } catch (error) {
    server.log.error({ err: error, key }, 'Redis 캐시 조회 실패');
    return null;
  }
}

async function setCacheData(
  server: FastifyInstance,
  key: string,
  data: HeatmapData[],
  expirationSeconds: number = 300
): Promise<void> {
  try {
    await redis.set(key, JSON.stringify(data), { EX: expirationSeconds });
  } catch (error) {
    server.log.error({ err: error, key }, 'Redis 캐시 저장 실패');
  }
}

function formatHeatmapData(item: StudyHeatmapRow): HeatmapData {
  if (!item.date || !item.timeSpent) {
    throw createError(
      ErrorType.DATABASE_ERROR,
      { item },
      '잘못된 데이터 형식이 발견되었습니다.'
    );
  }

  const localDate = formatDate(item.date, DEFAULT_TIMEZONE);
  const timeSpentSeconds = Number(item.timeSpent);

  if (isNaN(timeSpentSeconds)) {
    throw createError(
      ErrorType.DATABASE_ERROR,
      { item },
      '잘못된 시간 데이터 형식입니다.'
    );
  }

  const hours = timeSpentSeconds / 3600;
  const colorLevel = getColorLevel(hours);

  return {
    date: localDate,
    studyTimeHours: hours,
    colorLevel,
    studyTimeFormatted: timeSpentSeconds
  };
}

async function getHeatmapDataForDateRange(
  userId: string,
  startDate: Date,
  endDate: Date
): Promise<StudyHeatmapRow[]> {
  return db
    .select({
      date: studyHeatmap.date,
      timeSpent: studyHeatmap.timeSpent
    })
    .from(studyHeatmap)
    .where(
      and(
        eq(studyHeatmap.userId, userId),
        between(
          studyHeatmap.date,
          startDate,
          endDate
        )
      )
    )
    .orderBy(desc(studyHeatmap.date));
}

export async function heatmapRoutes(server: FastifyInstance) {
  server.setErrorHandler(async (error, request, reply) => {
    server.log.error(error);

    if ('type' in error && typeof error.type === 'string' && Object.values(ErrorType).includes(error.type as ErrorType)) {
      const appError = error as AppError;
      return reply
        .status(appError.statusCode || 500)
        .send(createErrorResponse(appError));
    }

    if (error.name === 'DrizzleError') {
      const appError = createError(
        ErrorType.DATABASE_ERROR,
        error
      );
      return reply
        .status(500)
        .send(createErrorResponse(appError));
    }

    if (error.name === 'RedisError') {
      const appError = createError(
        ErrorType.REDIS_CACHE_ERROR,
        error
      );
      return reply
        .status(500)
        .send(createErrorResponse(appError));
    }

    const appError = createError(
      ErrorType.UNKNOWN,
      error
    );
    return reply
      .status(500)
      .send(createErrorResponse(appError));
  });

  server.get('/api/heatmap', {
    schema: GetHeatmapSchema,
    preValidation: async (request, reply) => {
      await server.authenticate(request, reply);
    }
  }, async (request, reply) => {
    const { id: userId } = request.user as JWTPayload;

    // 오늘 날짜 데이터는 항상 실시간으로 조회
    const today = getCurrentDateInTimezone(DEFAULT_TIMEZONE);
    const todayUTC = convertToUTC(today, DEFAULT_TIMEZONE);
    const startOfDay = new Date(todayUTC);
    startOfDay.setUTCHours(0, 0, 0, 0);
    const endOfDay = new Date(todayUTC);
    endOfDay.setUTCHours(23, 59, 59, 999);

    const todayData = await getHeatmapDataForDateRange(userId, startOfDay, endOfDay);
    const formattedTodayData = todayData.map(formatHeatmapData);

    // 과거 데이터는 캐시에서 조회
    const cacheKey = `heatmap:past:${userId}`;
    let pastData: HeatmapData[] = await getCacheData(server, cacheKey) || [];

    if (!pastData.length) {
      const oneYearAgo = new Date(today);
      oneYearAgo.setFullYear(today.getFullYear() - 1);
      const oneYearAgoUTC = convertToUTC(oneYearAgo, DEFAULT_TIMEZONE);

      if (oneYearAgoUTC > todayUTC) {
        throw createError(
          ErrorType.INVALID_DATE_RANGE,
          { today: todayUTC, oneYearAgo: oneYearAgoUTC },
          '잘못된 날짜 범위입니다.'
        );
      }

      const pastHeatmapData = await getHeatmapDataForDateRange(userId, oneYearAgoUTC, startOfDay);
      pastData = pastHeatmapData.map(formatHeatmapData);

      // 과거 데이터는 7일 동안 캐시
      await setCacheData(server, cacheKey, pastData, 60 * 60 * 24 * 7);
    }

    const response: HeatmapResponse = {
      success: true,
      heatmap: [...pastData, ...formattedTodayData]
    };

    return reply.send(response);
  });

} 