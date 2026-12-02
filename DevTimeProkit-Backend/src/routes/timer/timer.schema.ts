import { Type, Static } from '@sinclair/typebox';
import { FastifySchema } from 'fastify';
import { SplitTimeType, TaskInputType } from '../../schemas/domain-types';
import { DateTimeString } from '../../schemas/common-types';
import { ErrorResponse } from '../../schemas/common-responses';
import { UuidParam } from '../../schemas/common-params';

export const StartTimerSchema: FastifySchema = {
  tags: ['timer'],
  description: '타이머 시작',
  summary: '학습 타이머를 시작하고 오늘의 목표와 할 일 목록을 함께 생성합니다. 이미 실행 중인 타이머가 있으면 409 오류와 기존 timerId를 반환합니다.',
  security: [{ bearerAuth: [] }],
  body: Type.Object({
    todayGoal: Type.String({
      description: '오늘의 목표 (30자 이내)',
      minLength: 1,
      maxLength: 30
    }),
    tasks: Type.Optional(Type.Array(Type.String({
      description: '할 일 내용 (각 30자 이내)',
      minLength: 1,
      maxLength: 30
    })))
  }),
  response: {
    201: Type.Object({
      message: Type.String({ description: '성공 메시지' }),
      studyLogId: Type.String({ description: '생성된 학습 기록 ID' }),
      timerId: Type.String({ description: '생성된 타이머 ID' }),
      startTime: DateTimeString
    }),
    409: Type.Object({
      error: Type.Object({
        message: Type.String({ description: '에러 메시지' })
      }),
      data: Type.Object({
        timerId: Type.String({ description: '이미 실행 중인 타이머 ID' })
      })
    })
  }
};

export const UpdateTimerSchema: FastifySchema = {
  tags: ['timer'],
  description: '타이머 업데이트',
  summary: '진행 중인 타이머의 splitTimes(구간별 학습 시간)를 갱신합니다. 학습 중 주기적으로 호출해 경과 시간을 기록합니다.',
  security: [{ bearerAuth: [] }],
  params: UuidParam('timerId', '타이머 ID'),
  body: Type.Object({
    splitTimes: Type.Array(SplitTimeType)
  }),
  response: {
    200: Type.Object({
      message: Type.String({ description: '성공 메시지' }),
      startTime: DateTimeString,
      splitTimes: Type.Array(SplitTimeType),
      lastUpdateTime: DateTimeString
    })
  }
};

export const GetActiveTimerSchema: FastifySchema = {
  tags: ['timer'],
  description: '활성 타이머 조회',
  summary: '현재 실행 중인 타이머 정보를 조회합니다. 활성 타이머가 없으면 404를 반환합니다.',
  security: [{ bearerAuth: [] }],
  response: {
    200: Type.Object({
      timerId: Type.String({ description: '타이머 ID' }),
      studyLogId: Type.String({ description: '학습 기록 ID' }),
      splitTimes: Type.Array(SplitTimeType),
      startTime: DateTimeString,
      lastUpdateTime: Type.String({
        format: 'date-time',
        description: '마지막 업데이트 시간 (업데이트 전에는 null)',
        nullable: true
      })
    }),
    404: ErrorResponse
  }
};

export const StopTimerBodySchema = Type.Object({
  splitTimes: Type.Array(SplitTimeType),
  review: Type.String({
    minLength: 15,
    description: '회고 내용 (15자 이상)'
  }),
  tasks: Type.Array(TaskInputType)
});

export const StopTimerResponseSchema = Type.Object({
  message: Type.String({ description: '성공 메시지' }),
  totalTime: Type.Number({ description: '총 학습 시간 (밀리초)' }),
  endTime: DateTimeString
});

export type StopTimerResponse = Static<typeof StopTimerResponseSchema>;

export const StopTimerSchema: FastifySchema = {
  tags: ['timer'],
  description: '타이머 종료',
  summary: '타이머를 종료하고 총 학습 시간, 회고, 할 일 완료 상태를 저장합니다. 학습 기록과 히트맵 데이터가 함께 갱신됩니다.',
  security: [{ bearerAuth: [] }],
  params: UuidParam('timerId', '타이머 ID'),
  body: StopTimerBodySchema,
  response: {
    200: StopTimerResponseSchema
  }
};

export const DeleteTimerSchema: FastifySchema = {
  tags: ['timer'],
  description: '타이머 삭제',
  summary: '타이머와 연결된 오늘의 목표, 할 일, 회고 데이터를 모두 삭제합니다. 학습을 처음부터 다시 시작할 때 사용합니다.',
  security: [{ bearerAuth: [] }],
  params: UuidParam('timerId', '타이머 ID'),
  response: {
    200: Type.Object({
      message: Type.String({ description: '성공 메시지' })
    }),
    404: ErrorResponse
  }
};
