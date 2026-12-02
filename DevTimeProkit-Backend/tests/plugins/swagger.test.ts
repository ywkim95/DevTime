import { FastifyInstance } from 'fastify';
import { swaggerPlugin } from '../../src/plugins/swagger';

// 모듈 모킹
jest.mock('@fastify/swagger', () => jest.fn());
jest.mock('@fastify/swagger-ui', () => jest.fn());

describe('Swagger Plugin Unit Tests', () => {
  let mockServer: Partial<FastifyInstance>;

  beforeEach(() => {
    mockServer = {
      register: jest.fn()
    };
  });

  it('swagger와 swagger-ui가 올바른 설정으로 등록되어야 함', async () => {
    await swaggerPlugin(mockServer as FastifyInstance);

    expect(mockServer.register).toHaveBeenCalledTimes(2);
    const calls = (mockServer.register as jest.Mock).mock.calls;

    // swagger 설정 검증
    expect(calls[0][1]).toEqual({
      openapi: {
        openapi: '3.0.3',
        info: {
          title: 'Dev Time API',
          description: 'Dev Time API 연습용 문서',
          version: '1.0.0',
        },
        tags: [
          { name: 'auth', description: '인증 관련 API (로그인/로그아웃/토큰 갱신)' },
          { name: 'signup', description: '회원가입 관련 API' },
          { name: 'profile', description: '프로필 관리 API' },
          { name: 'timer', description: '학습 타이머 관리 API' },
          { name: 'task', description: '할 일 관리 API' },
          { name: 'study-logs', description: '학습 기록 조회 API' },
          { name: 'ranking', description: '유저 랭킹 조회 API' },
          { name: 'tech-stack', description: '기술 스택 관리 API' },
          { name: 'file', description: '파일 업로드 API' },
          { name: 'stats', description: '학습 통계 조회 API' },
          { name: 'heatmap', description: '학습 히트맵 조회 API' },
        ],
        components: {
          securitySchemes: {
            bearerAuth: {
              type: 'http',
              scheme: 'bearer',
              bearerFormat: 'JWT'
            }
          }
        }
      },
      hideUntagged: true
    });

    // swagger-ui 설정 검증
    expect(calls[1][1]).toEqual({
      routePrefix: '/docs',
      uiConfig: {
        docExpansion: 'list',
        deepLinking: false,
        displayRequestDuration: true,
        filter: true,
        syntaxHighlight: {
          theme: 'monokai'
        }
      },
      staticCSP: false
    });
  });
}); 