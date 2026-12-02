import { Type } from '@sinclair/typebox';
import { FastifySchema } from 'fastify';

export const CareerEnum = Type.String({
  enum: ['경력 없음', '0 - 3년', '4 - 7년', '8 - 10년', '11년 이상']
});

export const PurposeEnum = Type.Union([
  Type.String({
    enum: ['취업 준비', '이직 준비', '단순 개발 역량 향상', '회사 내 프로젝트 원활하게 수행']
  }),
  Type.Object({
    type: Type.Literal('기타'),
    detail: Type.String()
  })
]);

export const CreateProfileSchema: FastifySchema = {
  tags: ['profile'],
  description: '프로필 생성',
  summary: '회원가입 후 최초 1회 프로필을 등록합니다. 경력, 공부 목적, 목표, 기술 스택, 프로필 이미지 URL을 저장합니다.',
  security: [{ bearerAuth: [] }],
  body: Type.Object({
    career: CareerEnum,
    purpose: PurposeEnum,
    goal: Type.Optional(Type.String()),
    techStacks: Type.Array(Type.String()),
    profileImage: Type.Optional(Type.String())
  }),
  response: {
    200: Type.Object({
      success: Type.Boolean(),
      message: Type.String()
    })
  }
};

export const GetProfileSchema: FastifySchema = {
  tags: ['profile'],
  description: '프로필 조회',
  summary: '로그인한 사용자의 이메일, 닉네임, 경력, 공부 목적, 목표, 기술 스택, 프로필 이미지를 조회합니다.',
  security: [{ bearerAuth: [] }],
  response: {
    200: Type.Object({
      email: Type.String(),
      nickname: Type.String(),
      profile: Type.Optional(Type.Object({
        career: Type.String(),
        purpose: PurposeEnum,
        goal: Type.Optional(Type.String()),
        techStacks: Type.Array(Type.String()),
        profileImage: Type.Optional(Type.String())
      }))
    })
  }
};

export const UpdateProfileSchema: FastifySchema = {
  tags: ['profile'],
  description: '프로필 수정',
  summary: '로그인한 사용자의 프로필 정보를 부분 수정합니다. 닉네임, 경력, 목적, 목표, 기술 스택, 프로필 이미지, 비밀번호 중 변경할 항목만 전달하면 됩니다.',
  security: [{ bearerAuth: [] }],
  body: Type.Object({
    nickname: Type.Optional(Type.String()),
    career: Type.Optional(CareerEnum),
    purpose: Type.Optional(PurposeEnum),
    goal: Type.Optional(Type.String()),
    techStacks: Type.Optional(Type.Array(Type.String())),
    profileImage: Type.Optional(Type.String()),
    password: Type.Optional(Type.String())
  }),
  response: {
    200: Type.Object({
      success: Type.Boolean(),
      message: Type.String()
    })
  }
};
