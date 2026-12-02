import { Type } from '@sinclair/typebox';
import { FastifySchema } from 'fastify';
import { TechStackType } from '../../schemas/domain-types';

export const GetTechStacksSchema: FastifySchema = {
  tags: ['tech-stack'],
  description: '기술 스택 검색',
  summary: '등록된 기술 스택 목록을 조회합니다. keyword 파라미터로 이름을 부분 검색할 수 있으며, 프로필 등록 시 기술 스택 선택에 사용합니다.',
  security: [{ bearerAuth: [] }],
  querystring: Type.Object({
    keyword: Type.Optional(Type.String({
      description: '검색 키워드'
    }))
  }),
  response: {
    200: Type.Object({
      results: Type.Array(TechStackType)
    })
  }
};

export const CreateTechStackSchema: FastifySchema = {
  tags: ['tech-stack'],
  description: '기술 스택 추가',
  summary: '새 기술 스택을 시스템에 등록합니다. 이미 존재하는 이름이면 중복 오류가 발생할 수 있습니다.',
  security: [{ bearerAuth: [] }],
  body: Type.Object({
    name: Type.String({
      minLength: 1,
      description: '기술 스택 이름'
    })
  }),
  response: {
    201: Type.Object({
      message: Type.String({ description: '성공 메시지' }),
      techStack: TechStackType
    })
  }
};
