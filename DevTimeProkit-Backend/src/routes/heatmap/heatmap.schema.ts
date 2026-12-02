import { Type } from '@sinclair/typebox';
import { FastifySchema } from 'fastify';

export const GetHeatmapSchema: FastifySchema = {
  tags: ['heatmap'],
  description: '학습 히트맵 조회',
  summary: '로그인한 사용자의 날짜별 학습 시간 히트맵(바다) 데이터를 조회합니다. 각 날짜의 학습 시간(시간 단위)과 색상 강도(0-5)를 반환합니다.',
  security: [{ bearerAuth: [] }],
  response: {
    200: Type.Object({
      heatmap: Type.Array(
        Type.Object({
          date: Type.String({ description: '날짜 (YYYY-MM-DD)' }),
          studyTimeHours: Type.Number({ description: '학습 시간 (시간 단위)' }),
          colorLevel: Type.Number({ description: '색상 레벨 (0-5)' })
        })
      )
    })
  }
};
