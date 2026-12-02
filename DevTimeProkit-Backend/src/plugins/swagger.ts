import { FastifyInstance } from 'fastify';
import swagger from '@fastify/swagger';
import swaggerUi from '@fastify/swagger-ui';
import { config } from '../config';

export async function swaggerPlugin(server: FastifyInstance) {
  await server.register(swagger, {
    openapi: {
      openapi: '3.0.3',
      info: {
        title: 'Dev Time API',
        description: 'Dev Time API Docs',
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

  await server.register(swaggerUi, {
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
}

