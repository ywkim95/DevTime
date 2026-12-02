import { FastifyInstance } from 'fastify';
import { buildServer } from '../../src/server';

// 테스트 환경에서는 rate limiting이 완화되므로 테스트용 값 사용
const MAX_REQUESTS = process.env.NODE_ENV === 'test' ? 5 : Number(process.env.RATE_LIMIT_MAX);
const TIME_WINDOW_MS = process.env.NODE_ENV === 'test' ? 10000 : Number(process.env.RATE_LIMIT_TIME_WINDOW);
const TIME_WINDOW_SEC = Math.ceil(TIME_WINDOW_MS / 1000);
const WAIT_TIME_MS = TIME_WINDOW_MS + 1000;

describe(`Rate Limit Plugin - IP 기반 (${MAX_REQUESTS}req/${TIME_WINDOW_SEC}sec)`, () => {
  let server: FastifyInstance;

  beforeAll(async () => {
    // rate limit 테스트를 위한 환경 변수 설정
    process.env.RATE_LIMIT_TEST = 'true';
    server = await buildServer();
  });

  afterAll(async () => {
    await server.close();
    // 환경 변수 정리
    delete process.env.RATE_LIMIT_TEST;
  });

  beforeEach(async () => {
    // 각 테스트 전에 rate limit 상태 초기화를 위해 잠시 대기
    await new Promise(resolve => setTimeout(resolve, 100));
  });

  const getAlternativeIP = (baseIP: string = '127.0.0.1'): string => {
    const parts = baseIP.split('.');
    const lastOctet = parseInt(parts[3]) + 1;
    return `${parts[0]}.${parts[1]}.${parts[2]}.${lastOctet}`;
  };

  it(`허용된 횟수(${MAX_REQUESTS}회)만큼 요청이 성공해야 함`, async () => {
    const testIP = '192.168.1.100'; // 고정 IP 사용

    for (let i = 1; i <= MAX_REQUESTS; i++) {
      const response = await server.inject({
        method: 'GET',
        url: '/health',
        remoteAddress: testIP
      });

      const expectedRemaining = MAX_REQUESTS - i;

      expect(response.statusCode).toBe(200);
      expect(response.headers['x-ratelimit-limit']).toBe(String(MAX_REQUESTS));
      expect(response.headers['x-ratelimit-remaining']).toBe(String(expectedRemaining));

      const body = JSON.parse(response.body);
      expect(body.status).toBe('ok');
    }
  });

  it(`제한 횟수(${MAX_REQUESTS}회)를 초과하면 429 에러를 반환해야 함`, async () => {
    // 다른 고정 IP를 사용해서 rate limit 테스트
    const testIP = '192.168.1.200';

    // 먼저 허용된 횟수만큼 요청을 보냄
    for (let i = 1; i <= MAX_REQUESTS; i++) {
      const response = await server.inject({
        method: 'GET',
        url: '/health',
        remoteAddress: testIP
      });
      expect(response.statusCode).toBe(200);
    }

    // 이제 제한을 초과하는 요청을 보냄
    const response = await server.inject({
      method: 'GET',
      url: '/health',
      remoteAddress: testIP
    });

    expect(response.statusCode).toBe(429);
    expect(response.headers['x-ratelimit-limit']).toBe(String(MAX_REQUESTS));
    expect(response.headers['x-ratelimit-remaining']).toBe('0');

    const body = JSON.parse(response.body);
    expect(body.code).toBe('TOO_MANY_REQUESTS');
    expect(body.error).toBe('Too Many Requests');
    expect(body.message).toBe('요청이 너무 많습니다. 잠시 후 다시 시도해주세요.');
    expect(body.statusCode).toBe(429);
    expect(body.expiresIn).toBeGreaterThan(0);
  });

  it('다른 IP에서는 독립적으로 제한이 적용되어야 함', async () => {
    const differentIP = getAlternativeIP();

    const response = await server.inject({
      method: 'GET',
      url: '/health',
      remoteAddress: differentIP
    });

    // 첫 번째 IP는 이미 제한에 걸렸지만, 새로운 IP는 정상 요청 가능
    expect(response.statusCode).toBe(200);
    expect(response.headers['x-ratelimit-remaining']).toBe(String(MAX_REQUESTS - 1));
  });

  it(`시간이 지나면(${TIME_WINDOW_SEC}초 후) 다시 요청할 수 있어야 함`, async () => {
    await new Promise(resolve => setTimeout(resolve, WAIT_TIME_MS));

    const response = await server.inject({
      method: 'GET',
      url: '/health'
    });

    const expectedRemaining = MAX_REQUESTS - 1;

    expect(response.statusCode).toBe(200);
    expect(response.headers['x-ratelimit-limit']).toBe(String(MAX_REQUESTS));
    expect(response.headers['x-ratelimit-remaining']).toBe(String(expectedRemaining));
  }, WAIT_TIME_MS + 5000);
}); 