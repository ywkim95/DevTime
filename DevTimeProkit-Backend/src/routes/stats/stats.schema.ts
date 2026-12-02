import { Type } from '@sinclair/typebox';
import { FastifySchema } from 'fastify';

export const GetStudyStatsSchema: FastifySchema = {
  tags: ['stats'],
  description: '학습 통계 조회',
  summary: '로그인한 사용자의 학습 통계를 조회합니다. 연속 학습 일수, 총·일 평균 학습 시간, 목표 달성률, 요일별 평균 학습 시간을 반환합니다.',
  security: [{ bearerAuth: [] }],
  response: {
    200: Type.Object({
      consecutiveDays: Type.Number({ description: '연속 공부 일수' }),
      totalStudyTime: Type.Number({ description: '총 공부 시간(초)' }),
      averageDailyStudyTime: Type.Number({ description: '일 평균 공부 시간(초)' }),
      taskCompletionRate: Type.Number({ description: '목표 달성률(%)' }),
      weekdayStudyTime: Type.Object({
        Monday: Type.Number({ description: '월요일 평균 공부 시간(초)' }),
        Tuesday: Type.Number({ description: '화요일 평균 공부 시간(초)' }),
        Wednesday: Type.Number({ description: '수요일 평균 공부 시간(초)' }),
        Thursday: Type.Number({ description: '목요일 평균 공부 시간(초)' }),
        Friday: Type.Number({ description: '금요일 평균 공부 시간(초)' }),
        Saturday: Type.Number({ description: '토요일 평균 공부 시간(초)' }),
        Sunday: Type.Number({ description: '일요일 평균 공부 시간(초)' })
      })
    })
  }
};
