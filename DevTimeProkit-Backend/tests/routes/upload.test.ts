import { app } from '../setup';
import { db } from '../../src/config/database';
import { users } from '../../src/db/schema/users';
import { hashPassword } from '../../src/utils/password';
import { AUTH_MESSAGES, UPLOAD_MESSAGES } from '../../src/constants/error-messages';
import { eq } from 'drizzle-orm';

describe('Upload 통합 Tests', () => {
  const testUser = {
    email: 'testUpload@example.com',
    password: 'testUploadTest12!@',
    nickname: '업로드테스트유저'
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
  });

  afterAll(async () => {
    await db.delete(users).where(eq(users.email, testUser.email));
  });

  describe('POST /api/file/presigned-url', () => {

    it('유효한 파일명과 contentType으로 presigned URL 발급 성공해야 함', async () => {
      const response = await app.inject({
        method: 'POST',
        url: '/api/file/presigned-url',
        headers: {
          authorization: `Bearer ${accessToken}`
        },
        payload: {
          fileName: 'test.jpg',
          contentType: 'image/jpeg'
        }
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.payload);
      expect(body).toMatchObject({
        presignedUrl: expect.any(String),
        key: expect.stringMatching(/^uploads\/test-\d+-[a-f0-9]+\.jpg$/)
      });
    });

    it('인증되지 않은 요청은 실패해야 함', async () => {
      const response = await app.inject({
        method: 'POST',
        url: '/api/file/presigned-url',
        payload: {
          fileName: 'test.jpg',
          contentType: 'image/jpeg'
        }
      });

      expect(response.statusCode).toBe(401);
      expect(JSON.parse(response.payload)).toMatchObject({
        success: false,
        error: {
          message: AUTH_MESSAGES.ERROR.UNAUTHORIZED
        }
      });
    });

    it('잘못된 파일명으로 실패해야 함', async () => {
      const response = await app.inject({
        method: 'POST',
        url: '/api/file/presigned-url',
        headers: {
          authorization: `Bearer ${accessToken}`
        },
        payload: {
          fileName: '',
          contentType: 'image/jpeg'
        }
      });
      expect(response.statusCode).toBe(400);
    });

    it('잘못된 contentType으로 실패해야 함', async () => {
      const response = await app.inject({
        method: 'POST',
        url: '/api/file/presigned-url',
        headers: {
          authorization: `Bearer ${accessToken}`
        },
        payload: {
          fileName: 'test.jpg',
          contentType: ''
        }
      });

      expect(response.statusCode).toBe(400);
      expect(JSON.parse(response.payload)).toMatchObject({
        success: false,
        error: {
          message: UPLOAD_MESSAGES.ERROR.INVALID_MIME_TYPE
        }
      });
    });
  });
}); 