import { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { AUTH_MESSAGES } from '../constants/error-messages';
import { sessionManager } from '../config/redis';
import { JWTPayload } from '../types/auth';

export async function authPlugin(server: FastifyInstance) {
  server.decorate('authenticate', async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const decoded = await request.jwtVerify<JWTPayload>();

      // Redis 세션 확인
      const session = await sessionManager.getSession(decoded.id);

      // 세션이 없거나(로그아웃/만료), 토큰이 유효하지 않은 경우(다른 기기 로그인)
      if (!session) {
        throw new Error('Session not found');
      }

      // 토큰 발급 시점(iat)과 세션의 마지막 로그인 시점(lastLoginAt) 비교
      // lastLoginAt이 iat보다 2초 이상 늦은 경우 (즉, 토큰 발급 후 새로운 로그인이 발생한 경우)
      const lastLoginTime = new Date(session.deviceInfo.lastLoginAt).getTime();
      const tokenTime = decoded.iat * 1000;

      if (lastLoginTime - tokenTime > 2000) {
        throw new Error('Token invalidated by new login');
      }

    } catch (err) {
      reply.status(401).send({
        success: false,
        error: {
          message: AUTH_MESSAGES.ERROR.UNAUTHORIZED,
          statusCode: 401
        }
      });
    }
  });
}

// FastifyInstance에 authenticate 메서드 타입 추가
declare module 'fastify' {
  interface FastifyInstance {
    authenticate: (request: FastifyRequest, reply: FastifyReply) => Promise<void>;
  }
} 