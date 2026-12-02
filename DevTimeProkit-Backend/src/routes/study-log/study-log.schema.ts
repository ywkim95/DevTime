import { Type } from '@sinclair/typebox';
import { FastifySchema } from 'fastify';
import { TaskType } from '../../schemas/domain-types';
import { PaginationType, DateString } from '../../schemas/common-types';
import { SuccessResponse } from '../../schemas/common-responses';
import { StringParam } from '../../schemas/common-params';

export const GetStudyLogsSchema: FastifySchema = {
  tags: ['study-logs'],
  description: '학습 기록 목록 조회',
  summary: '로그인한 사용자의 학습 기록 목록을 페이지네이션으로 조회합니다. date 파라미터로 특정 날짜 기록만 필터링할 수 있습니다.',
  security: [{ bearerAuth: [] }],
  querystring: Type.Object({
    page: Type.Optional(Type.Number({ minimum: 1, default: 1 })),
    limit: Type.Optional(Type.Number({ minimum: 1, maximum: 50, default: 10 })),
    date: Type.Optional(DateString)
  }),
  response: {
    200: Type.Object({
      success: Type.Boolean(),
      data: Type.Object({
        studyLogs: Type.Array(Type.Object({
          id: Type.String({ description: '학습 기록 ID' }),
          date: DateString,
          todayGoal: Type.String({ description: '오늘의 목표' }),
          studyTime: Type.Number({ description: '학습 시간 (초)' }),
          totalTasks: Type.Number({ description: '전체 할 일 개수' }),
          incompleteTasks: Type.Number({ description: '미완료 할 일 개수' }),
          completionRate: Type.Number({ description: '완료율 (%)' })
        })),
        pagination: PaginationType
      })
    })
  }
};

export const GetStudyLogDetailSchema: FastifySchema = {
  tags: ['study-logs'],
  description: '학습 기록 상세 조회',
  summary: '특정 학습 기록의 상세 정보를 조회합니다. 오늘의 목표, 학습 시간, 할 일 목록, 회고, 완료율을 포함합니다.',
  security: [{ bearerAuth: [] }],
  params: StringParam('studyLogId', '학습 기록 ID'),
  response: {
    200: Type.Object({
      success: Type.Boolean(),
      data: Type.Object({
        id: Type.String({ description: '학습 기록 ID' }),
        date: DateString,
        todayGoal: Type.String({ description: '오늘의 목표' }),
        studyTime: Type.Number({ description: '학습 시간 (초)' }),
        tasks: Type.Array(TaskType),
        review: Type.String({ description: '회고' }),
        completionRate: Type.Number({ description: '완료율 (%)' })
      })
    })
  }
};

export const DeleteStudyLogSchema: FastifySchema = {
  tags: ['study-logs'],
  description: '학습 기록 삭제',
  summary: '특정 학습 기록과 연결된 타이머, 할 일, 회고 데이터를 모두 삭제합니다. 삭제 후에는 복구할 수 없습니다.',
  security: [{ bearerAuth: [] }],
  params: StringParam('studyLogId', '학습 기록 ID'),
  response: {
    200: SuccessResponse
  }
};
