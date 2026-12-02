import { Type } from '@sinclair/typebox';
import { FastifySchema } from 'fastify';
import { TaskInputType } from '../../schemas/domain-types';
import { ErrorResponse, SuccessResponse } from '../../schemas/common-responses';
import { UuidParam } from '../../schemas/common-params';

export const UpdateTasksSchema: FastifySchema = {
  tags: ['task'],
  description: '할 일 목록 수정',
  summary: '타이머 진행 중 학습 기록(studyLogId)에 연결된 할 일 목록을 전체 교체합니다. 완료 여부(isCompleted)를 포함해 한 번에 갱신합니다.',
  security: [{ bearerAuth: [] }],
  params: UuidParam('studyLogId', '학습 기록 ID'),
  body: Type.Object({
    tasks: Type.Array(TaskInputType, { minItems: 0 })
  }),
  response: {
    200: SuccessResponse,
    400: ErrorResponse,
    404: ErrorResponse
  }
};
