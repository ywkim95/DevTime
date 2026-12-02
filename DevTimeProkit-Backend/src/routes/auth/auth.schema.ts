import { Type } from '@sinclair/typebox';
import { FastifySchema } from 'fastify';

export const SignupSchema: FastifySchema = {
  tags: ['signup'],
  description: '회원가입',
  summary: '이메일, 닉네임, 비밀번호로 새 계정을 생성합니다. 이메일·닉네임 중복 검사와 비밀번호 형식(8자 이상, 영문+숫자) 검증을 수행합니다.',
  body: Type.Object({
    email: Type.String({
      description: '사용자 이메일',
      examples: ['test@example.com'],
    }),
    nickname: Type.String({
      description: '사용자 닉네임',
      examples: ['데품타'],
    }),
    password: Type.String({
      description: '비밀번호 (8자 이상, 영문과 숫자 조합)',
      examples: ['Test1234']
    }),
    confirmPassword: Type.String({
      description: '비밀번호 확인',
      examples: ['Test1234']
    })
  }),
  response: {
    201: Type.Object({
      success: Type.Boolean(),
      message: Type.String()
    })
  }
};

export const LoginSchema: FastifySchema = {
  tags: ['auth'],
  description: '로그인',
  summary: '이메일과 비밀번호로 로그인하고 accessToken·refreshToken을 발급받습니다. 다른 기기에서 이미 로그인 중이면 기존 세션이 종료될 수 있습니다.',
  body: Type.Object({
    email: Type.String({
      description: '사용자 이메일',
      examples: ['test@example.com']
    }),
    password: Type.String({
      description: '비밀번호',
      examples: ['Test1234']
    })
  }),
  response: {
    200: Type.Object({
      success: Type.Boolean(),
      message: Type.String(),
      accessToken: Type.String(),
      refreshToken: Type.String(),
      isFirstLogin: Type.Boolean({
        description: '첫 로그인 여부 (true: 최초 로그인, false: 재로그인)'
      }),
      isDuplicateLogin: Type.Boolean({
        description: '중복 로그인 여부 (true: 다른 기기에서 로그아웃됨, false: 일반 로그인)'
      })
    })
  }
};

export const LogoutSchema: FastifySchema = {
  tags: ['auth'],
  description: '로그아웃',
  summary: '현재 로그인 세션을 종료하고 refreshToken을 무효화합니다. 이후 accessToken으로 API를 호출할 수 없습니다.',
  security: [{ bearerAuth: [] }],
  response: {
    200: Type.Object({
      success: Type.Boolean(),
      message: Type.String()
    })
  }
};

export const RefreshSchema: FastifySchema = {
  tags: ['auth'],
  description: '토큰 갱신',
  summary: '만료된 accessToken을 refreshToken으로 재발급합니다. refreshToken이 유효하지 않거나 다른 기기에서 로그인한 경우 실패합니다.',
  body: Type.Object({
    refreshToken: Type.String({
      description: '리프레시 토큰',
      examples: ['eyJhbGciOi...']
    })
  }),
  response: {
    200: Type.Object({
      success: Type.Boolean(),
      accessToken: Type.String()
    })
  }
};

export const CheckEmailSchema: FastifySchema = {
  tags: ['signup'],
  description: '이메일 중복 확인',
  summary: '회원가입 전 이메일 사용 가능 여부를 확인합니다. 이미 등록된 이메일이면 available: false를 반환합니다.',
  querystring: Type.Object({
    email: Type.String({
      description: '확인할 이메일',
      examples: ['test@example.com']
    })
  }),
  response: {
    200: Type.Object({
      success: Type.Boolean(),
      available: Type.Boolean({
        description: '이메일 사용 가능 여부 (true: 사용 가능, false: 중복)'
      }),
      message: Type.String()
    })
  }
};

export const CheckNicknameSchema: FastifySchema = {
  tags: ['signup'],
  description: '닉네임 중복 확인',
  summary: '회원가입 전 닉네임 사용 가능 여부를 확인합니다. 이미 사용 중인 닉네임이면 available: false를 반환합니다.',
  querystring: Type.Object({
    nickname: Type.String({
      description: '확인할 닉네임',
      examples: ['데품타']
    })
  }),
  response: {
    200: Type.Object({
      success: Type.Boolean(),
      available: Type.Boolean({
        description: '닉네임 사용 가능 여부 (true: 사용 가능, false: 중복)'
      }),
      message: Type.String()
    })
  }
};
