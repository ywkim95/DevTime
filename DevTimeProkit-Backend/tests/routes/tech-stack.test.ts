import { app } from '../setup';
import { db } from '../../src/config/database';
import { users } from '../../src/db/schema/users';
import { techStacks } from '../../src/db/schema/tech-stacks';
import { hashPassword } from '../../src/utils/password';
import { eq } from 'drizzle-orm';

describe('Tech Stack 통합 Tests', () => {
  const testUser = {
    email: 'techStackTest@example.com',
    password: 'techStackTestTest12!@',
    nickname: '기술스택테스트유저'
  };

  let accessToken: string;

  beforeAll(async () => {
    // 테스트용 사용자 생성
    const hashedPassword = await hashPassword(testUser.password);
    await db.insert(users).values({
      email: testUser.email,
      password: hashedPassword,
      nickname: testUser.nickname
    });

    // 로그인하여 토큰 발급
    const response = await app.inject({
      method: 'POST',
      url: '/api/auth/login',
      payload: {
        email: testUser.email,
        password: testUser.password
      }
    });

    const body = JSON.parse(response.payload);
    accessToken = body.accessToken;

    // 기존 기술 스택 데이터 삭제 후 테스트 데이터 추가
    await db.delete(techStacks);
    await db.insert(techStacks).values([
      { name: 'JavaScript' },
      { name: 'TypeScript' },
      { name: 'React' }
    ]);
  });

  afterAll(async () => {
    await db.delete(techStacks);  // 모든 tech stack 삭제
    await db.delete(users);
  });

  describe('GET /api/tech-stacks', () => {
    it('키워드로 기술 스택 검색 성공해야 함', async () => {
      const response = await app.inject({
        method: 'GET',
        url: '/api/tech-stacks?keyword=Script',
        headers: {
          authorization: `Bearer ${accessToken}`
        }
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.payload);
      expect(body.results).toHaveLength(2);
      expect(body.results.map((tech: { name: string }) => tech.name)).toEqual(
        expect.arrayContaining(['JavaScript', 'TypeScript'])
      );
    });

    it('인증되지 않은 요청은 실패해야 함', async () => {
      const response = await app.inject({
        method: 'GET',
        url: '/api/tech-stacks'
      });

      expect(response.statusCode).toBe(401);
    });

    it('빈 키워드로 검색 시 전체 목록을 반환해야 함', async () => {
      const response = await app.inject({
        method: 'GET',
        url: '/api/tech-stacks',
        headers: {
          authorization: `Bearer ${accessToken}`
        }
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.payload);
      expect(body.results.length).toBeGreaterThanOrEqual(3);
    });
  });

  describe('POST /api/tech-stacks', () => {
    it('새로운 기술 스택 추가 성공해야 함', async () => {
      const response = await app.inject({
        method: 'POST',
        url: '/api/tech-stacks',
        headers: {
          authorization: `Bearer ${accessToken}`
        },
        payload: {
          name: 'Vue.js'
        }
      });

      expect(response.statusCode).toBe(201);
      const body = JSON.parse(response.payload);
      expect(body).toMatchObject({
        message: '기술 스택이 성공적으로 추가되었습니다.',
        techStack: {
          name: 'Vue.js'
        }
      });
    });

    it('중복된 기술 스택 추가 실패해야 함', async () => {
      const response = await app.inject({
        method: 'POST',
        url: '/api/tech-stacks',
        headers: {
          authorization: `Bearer ${accessToken}`
        },
        payload: {
          name: 'JavaScript'
        }
      });

      expect(response.statusCode).toBe(400);
      expect(JSON.parse(response.payload)).toMatchObject({
        success: false,
        error: {
          message: '해당 기술 스택은 이미 존재합니다.'
        }
      });
    });

    it('빈 이름으로 추가 실패해야 함', async () => {
      const response = await app.inject({
        method: 'POST',
        url: '/api/tech-stacks',
        headers: {
          authorization: `Bearer ${accessToken}`
        },
        payload: {
          name: ''
        }
      });

      expect(response.statusCode).toBe(400);
    });

    it('인증되지 않은 요청은 실패해야 함', async () => {
      const response = await app.inject({
        method: 'POST',
        url: '/api/tech-stacks',
        payload: {
          name: 'NewTech'
        }
      });

      expect(response.statusCode).toBe(401);
    });
  });
});