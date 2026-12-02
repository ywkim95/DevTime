import { FastifyInstance } from 'fastify';
import rateLimit from '@fastify/rate-limit';
import { config } from '../config';

export async function rateLimitPlugin(server: FastifyInstance) {
  // 테스트 환경에서는 rate limiting을 완화하되, rate limit 테스트에서는 적절한 값 사용
  const isTest = process.env.NODE_ENV === 'test';
  const isRateLimitTest = process.env.NODE_ENV === 'test' && process.env.RATE_LIMIT_TEST === 'true';

  await server.register(rateLimit, {
    max: isRateLimitTest ? 5 : (isTest ? 10000 : config.rateLimit.max),
    timeWindow: isRateLimitTest ? 10000 : (isTest ? 60 * 1000 : config.rateLimit.timeWindow),
    keyGenerator: (request) => {
      return request.ip; // IP 기반으로 제한
    },

    errorResponseBuilder: function (request, context) {
      server.log.warn(`[limiter] ${request.ip} has exceeded request limits. (${request.method} ${request.url})`);

      return {
        code: 'TOO_MANY_REQUESTS',
        error: 'Too Many Requests',
        message: '요청이 너무 많습니다. 잠시 후 다시 시도해주세요.',
        statusCode: 429,
        expiresIn: Math.round(context.ttl / 1000) // 초 단위로 변환
      };
    }
  });
}

