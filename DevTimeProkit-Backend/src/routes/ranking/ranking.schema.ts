import { Type, Static } from '@sinclair/typebox';
import { FastifySchema } from 'fastify';
import { PurposeEnum, CareerEnum } from '../profile/profile.schema';
import { PaginationType } from '../../schemas/common-types';
import { TechStackSimpleType } from '../../schemas/domain-types';

export enum SortBy {
  TOTAL = 'total',
  AVERAGE_TIME = 'avg'
}

const SortBySchema = Type.String({
  enum: [SortBy.TOTAL, SortBy.AVERAGE_TIME],
  description: '정렬 기준 (total: 총 학습 시간, avg: 일 평균 학습 시간)'
});

/**
 * 랭킹 쿼리 스키마
 */
export const RankingQuerySchema = Type.Object({
  sortBy: Type.Optional(SortBySchema),
  page: Type.Optional(Type.Number({ minimum: 1, default: 1 })),
  limit: Type.Optional(Type.Number({ minimum: 1, maximum: 50, default: 10 }))
});

// TypeScript 타입을 스키마에서 자동 추론
export type RankingQuery = Static<typeof RankingQuerySchema>;

/**
 * 프로필 정보 스키마 (랭킹용)
 */
const ProfileInfoSchema = Type.Object({
  career: CareerEnum,
  purpose: PurposeEnum,
  profileImage: Type.String({ nullable: true }),
  techStacks: Type.Array(TechStackSimpleType, { maxItems: 5 })
});

/**
 * 랭킹 항목 스키마
 */
const RankingItemSchema = Type.Object({
  rank: Type.Number({ description: '순위' }),
  userId: Type.String({ description: '사용자 ID' }),
  nickname: Type.String({ description: '닉네임' }),
  totalStudyTime: Type.Number({ description: '총 학습 시간 (초)' }),
  averageStudyTime: Type.Number({ description: '일 평균 학습 시간 (초)' }),
  profile: ProfileInfoSchema
});

/**
 * 랭킹 응답 스키마
 */
export const RankingResponseSchema = Type.Object({
  success: Type.Boolean(),
  data: Type.Object({
    rankings: Type.Array(RankingItemSchema),
    pagination: PaginationType
  })
});

// TypeScript 타입을 스키마에서 자동 추론
export type RankingResponse = Static<typeof RankingResponseSchema>;

export const GetRankingsSchema: FastifySchema = {
  tags: ['ranking'],
  description: '전체 유저의 학습 시간 랭킹 조회',
  summary: '총 학습 시간 또는 일 평균 학습 시간을 기준으로 정렬된 랭킹을 조회합니다.',
  security: [{ bearerAuth: [] }],
  querystring: RankingQuerySchema,
  response: {
    200: RankingResponseSchema
  }
};

export const GetUserDashboardSchema: FastifySchema = {
  tags: ['ranking'],
  description: '특정 유저의 대시보드 조회',
  summary: '유저의 학습 통계, 히트맵, 최근 목표 달성 현황을 조회합니다.',
  security: [{ bearerAuth: [] }],
  params: Type.Object({
    userId: Type.String({ description: '조회할 사용자의 ID' })
  }),
  response: {
    200: Type.Object({
      user: Type.Object({
        nickname: Type.String({ description: '사용자 닉네임' }),
        profileImage: Type.String({ nullable: true, description: '프로필 이미지 URL' }),
        career: Type.String({ nullable: true, description: '개발 경력' }),
        goal: Type.String({ description: '개발 공부 목표' }),
        techStacks: Type.Array(TechStackSimpleType, { description: '기술 스택 목록' })
      }),
      stats: Type.Object({
        totalStudyTime: Type.Number({ description: '총 학습 시간 (초)' }),
        averageDailyTime: Type.Number({ description: '일 평균 학습 시간 (초)' }),
        studyDays: Type.Number({ description: '총 학습 일수' }),
        taskCompletionRate: Type.Number({ description: '목표 달성률 (%)' })
      }),
      heatmap: Type.Array(Type.Object({
        date: Type.String({ format: 'date-time', description: '학습 날짜' }),
        studyTimeHours: Type.Number({ description: '해당 일의 학습 시간 (시간)' }),
        colorLevel: Type.Number({ description: '히트맵 색상 강도 (0-4)' })
      })),
      recentGoals: Type.Array(Type.Object({
        id: Type.String({ description: '목표 ID' }),
        date: Type.String({ format: 'date-time', description: '목표 생성일' }),
        goal: Type.String({ description: '목표 내용' }),
        studyTime: Type.Number({ description: '해당 목표의 총 학습 시간 (초)' }),
        completionRate: Type.Number({ description: '목표 달성률 (%)' }),
        tasks: Type.Object({
          total: Type.Number({ description: '전체 할 일 개수' }),
          completed: Type.Number({ description: '완료된 할 일 개수' })
        })
      }))
    })
  }
}; 