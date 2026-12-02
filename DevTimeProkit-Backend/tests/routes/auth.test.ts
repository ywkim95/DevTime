import { app } from '../setup';
import { db } from '../../src/config/database';
import { users } from '../../src/db/schema/users';
import { goals } from '../../src/db/schema/goals';
import { timers } from '../../src/db/schema/timers';
import { hashPassword } from '../../src/utils/password';
import { eq } from 'drizzle-orm';
import { AUTH_MESSAGES } from '../../src/constants/error-messages';
import server from '../../src/server';
import { redisClient, sessionManager } from '../../src/config/redis';

describe('Auth 통합 Tests', () => {
  const getTestUser = (suffix = '') => ({
    email: `authTest${suffix}@example.com`,
    password: 'authTestTest12!@',
    nickname: `인증테스트유저${suffix}`
  });

  const testUser = getTestUser();
  const testUserConfirmPassword = {
    ...testUser,
    confirmPassword: testUser.password
  };

  let accessToken: string;
  let refreshToken: string;
  let userId: string;

  beforeAll(async () => {
    await db.delete(users);
    // Redis 초기화
    await redisClient.flushAll();
  });

  afterAll(async () => {
    await db.delete(users);
    await redisClient.flushAll();
  });

  describe('POST /api/signup', () => {
    afterEach(async () => {
      await db.delete(users).where(eq(users.email, testUser.email));
    });

    it('유효한 데이터로 회원가입 성공해야 함', async () => {
      const response = await app.inject({
        method: 'POST',
        url: '/api/signup',
        payload: testUserConfirmPassword
      });

      expect(response.statusCode).toBe(201);
      expect(JSON.parse(response.payload)).toMatchObject({
        success: true,
        message: AUTH_MESSAGES.SUCCESS.SIGNUP
      });

      // DB 확인
      const [createdUser] = await db
        .select()
        .from(users)
        .where(eq(users.email, testUser.email));

      expect(createdUser).toBeDefined();
      expect(createdUser.email).toBe(testUser.email);
      expect(createdUser.nickname).toBe(testUser.nickname);
    });

    it('이미 존재하는 이메일 및 닉네임으로는 회원가입 실패해야 함', async () => {
      // 첫 번째 회원가입
      await app.inject({
        method: 'POST',
        url: '/api/signup',
        payload: testUserConfirmPassword
      });

      // 같은 이메일로 다시 시도
      const response = await app.inject({
        method: 'POST',
        url: '/api/signup',
        payload: testUserConfirmPassword
      });

      expect(response.statusCode).toBe(400);
      expect(JSON.parse(response.payload)).toMatchObject({
        success: false,
        error: {
          message: AUTH_MESSAGES.ERROR.DUPLICATE_BOTH
        }
      });
    });

    it('비밀번호와 확인 비밀번호가 일치하지 않으면 실패해야 함', async () => {
      const response = await app.inject({
        method: 'POST',
        url: '/api/signup',
        payload: {
          ...testUser,
          confirmPassword: 'Different12!@'
        }
      });

      expect(response.statusCode).toBe(400);
      expect(JSON.parse(response.payload)).toMatchObject({
        success: false,
        error: {
          message: AUTH_MESSAGES.ERROR.PASSWORD_MISMATCH
        }
      });
    });
  });

  describe('POST /api/auth/login', () => {
    beforeAll(async () => {
      // 테스트용 사용자 생성
      const hashedPassword = await hashPassword(testUser.password);
      await db.insert(users).values({
        email: testUser.email,
        password: hashedPassword,
        nickname: testUser.nickname,
        lastLoginAt: null  // 명시적으로 null 설정
      });
    });


    afterAll(async () => {
      await db.delete(users).where(eq(users.email, testUser.email));
    });

    it('로그인 시 Redis 세션이 생성되어야 함', async () => {
      // 로그인 전 세션 확인
      const [user] = await db.select().from(users).where(eq(users.email, testUser.email));
      const sessionBeforeLogin = await sessionManager.getSession(user.id);
      expect(sessionBeforeLogin).toBeNull();

      // 로그인 요청
      const response = await app.inject({
        method: 'POST',
        url: '/api/auth/login',
        payload: {
          email: testUser.email,
          password: testUser.password
        },
        headers: {
          'user-agent': 'test-agent'
        }
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.payload);
      expect(body.refreshToken).toBeDefined();

      // 로그인 후 세션 확인
      const sessionAfterLogin = await sessionManager.getSession(user.id);
      expect(sessionAfterLogin).not.toBeNull();
      expect(sessionAfterLogin).toMatchObject({
        refreshToken: body.refreshToken,
        deviceInfo: {
          userAgent: 'test-agent',
          ip: expect.any(String),
          lastLoginAt: expect.any(String)
        }
      });
    });

    it('중복 로그인 시 자동으로 로그인되고 isDuplicateLogin이 true여야 함', async () => {
      // 기존 데이터 정리
      await db.delete(users).where(eq(users.email, testUser.email));

      // 테스트용 사용자 생성
      const hashedPassword = await hashPassword(testUser.password);
      await db.insert(users).values({
        email: testUser.email,
        password: hashedPassword,
        nickname: testUser.nickname,
        lastLoginAt: null
      });

      // 첫 번째 기기에서 로그인
      const firstLoginResponse = await app.inject({
        method: 'POST',
        url: '/api/auth/login',
        payload: {
          email: testUser.email,
          password: testUser.password
        },
        headers: {
          'user-agent': 'first-device'
        }
      });

      expect(firstLoginResponse.statusCode).toBe(200);
      const firstLoginBody = JSON.parse(firstLoginResponse.payload);

      // 두 번째 기기에서 로그인 시도 (중복 로그인 - 자동 처리)
      const secondLoginResponse = await app.inject({
        method: 'POST',
        url: '/api/auth/login',
        payload: {
          email: testUser.email,
          password: testUser.password
        },
        headers: {
          'user-agent': 'second-device'
        }
      });

      expect(secondLoginResponse.statusCode).toBe(200);
      const secondLoginBody = JSON.parse(secondLoginResponse.payload);

      expect(secondLoginBody).toMatchObject({
        success: true,
        message: AUTH_MESSAGES.SUCCESS.LOGIN,
        accessToken: expect.any(String),
        refreshToken: expect.any(String),
        isFirstLogin: false,
        isDuplicateLogin: true
      });

      // 첫 번째 세션의 토큰으로 갱신 시도 (실패해야 함)
      const refreshResponse = await app.inject({
        method: 'POST',
        url: '/api/auth/refresh',
        payload: {
          refreshToken: firstLoginBody.refreshToken
        }
      });

      expect(refreshResponse.statusCode).toBe(401);

      // 테스트 데이터 정리
      await db.delete(users).where(eq(users.email, testUser.email));
    });

    it('중복 로그인 시 기존 세션을 자동으로 무효화하고 새 세션을 생성해야 함', async () => {
      // 기존 데이터 정리
      await db.delete(users).where(eq(users.email, testUser.email));

      // 테스트용 사용자 생성
      const hashedPassword = await hashPassword(testUser.password);
      await db.insert(users).values({
        email: testUser.email,
        password: hashedPassword,
        nickname: testUser.nickname,
        lastLoginAt: null
      });

      // 첫 번째 기기에서 로그인
      const firstLoginResponse = await app.inject({
        method: 'POST',
        url: '/api/auth/login',
        payload: {
          email: testUser.email,
          password: testUser.password
        },
        headers: {
          'user-agent': 'first-device'
        }
      });

      expect(firstLoginResponse.statusCode).toBe(200);
      const firstLoginBody = JSON.parse(firstLoginResponse.payload);
      const [user] = await db.select().from(users).where(eq(users.email, testUser.email));

      // 첫 번째 세션 확인
      const firstSession = await sessionManager.getSession(user.id);
      expect(firstSession).toMatchObject({
        refreshToken: firstLoginBody.refreshToken,
        deviceInfo: {
          userAgent: 'first-device'
        }
      });

      // 두 번째 기기에서 로그인 (자동으로 첫 번째 세션 무효화)
      const secondLoginResponse = await app.inject({
        method: 'POST',
        url: '/api/auth/login',
        payload: {
          email: testUser.email,
          password: testUser.password
        },
        headers: {
          'user-agent': 'second-device'
        }
      });

      expect(secondLoginResponse.statusCode).toBe(200);
      const secondLoginBody = JSON.parse(secondLoginResponse.payload);

      expect(secondLoginBody).toMatchObject({
        success: true,
        message: AUTH_MESSAGES.SUCCESS.LOGIN,
        accessToken: expect.any(String),
        refreshToken: expect.any(String),
        isFirstLogin: false,
        isDuplicateLogin: true
      });

      // 새로운 세션 확인
      const newSession = await sessionManager.getSession(user.id);
      expect(newSession).toMatchObject({
        refreshToken: secondLoginBody.refreshToken,
        deviceInfo: {
          userAgent: 'second-device'
        }
      });

      // 첫 번째 세션의 토큰으로 갱신 시도 (실패해야 함)
      const refreshResponse = await app.inject({
        method: 'POST',
        url: '/api/auth/refresh',
        payload: {
          refreshToken: firstLoginBody.refreshToken
        }
      });

      expect(refreshResponse.statusCode).toBe(401);
      expect(JSON.parse(refreshResponse.payload)).toMatchObject({
        success: false,
        error: {
          message: AUTH_MESSAGES.ERROR.SESSION_EXPIRED
        }
      });

      // 테스트 데이터 정리
      await db.delete(users).where(eq(users.email, testUser.email));
    });

    it('첫 로그인 시 isFirstLogin이 true여야 함', async () => {
      const firstLoginUser = getTestUser('First');
      // 테스트용 사용자 생성
      const hashedPassword = await hashPassword(firstLoginUser.password);
      const [createdUser] = await db.insert(users).values({
        email: firstLoginUser.email,
        password: hashedPassword,
        nickname: firstLoginUser.nickname,
        lastLoginAt: null,
        refreshToken: null
      }).returning();


      const response = await app.inject({
        method: 'POST',
        url: '/api/auth/login',
        payload: {
          email: firstLoginUser.email,
          password: firstLoginUser.password
        }
      });

      const body = JSON.parse(response.payload);
      accessToken = body.accessToken;
      refreshToken = body.refreshToken;

      expect(response.statusCode).toBe(200);
      expect(body).toMatchObject({
        success: true,
        message: AUTH_MESSAGES.SUCCESS.LOGIN,
        accessToken: expect.any(String),
        refreshToken: expect.any(String),
        isFirstLogin: true
      });
    });

    it('두 번째 로그인 시 중복 로그인 자동 처리되어야 함', async () => {
      // 독립적인 테스트 사용자 생성
      const testUser2 = {
        email: 'duplicate-test@test.com',
        password: 'Test1234',
        nickname: 'duplicate-test'
      };

      const hashedPassword = await hashPassword(testUser2.password);
      await db.insert(users).values({
        email: testUser2.email,
        password: hashedPassword,
        nickname: testUser2.nickname,
        lastLoginAt: null
      });

      try {
        // 먼저 첫 번째 로그인으로 세션 생성
        await app.inject({
          method: 'POST',
          url: '/api/auth/login',
          payload: {
            email: testUser2.email,
            password: testUser2.password
          }
        });

        // 두 번째 로그인 시도 (중복 로그인 - 자동 처리)
        const response = await app.inject({
          method: 'POST',
          url: '/api/auth/login',
          payload: {
            email: testUser2.email,
            password: testUser2.password
          }
        });

        const body = JSON.parse(response.payload);
        expect(response.statusCode).toBe(200);
        expect(body).toMatchObject({
          success: true,
          message: AUTH_MESSAGES.SUCCESS.LOGIN,
          accessToken: expect.any(String),
          refreshToken: expect.any(String),
          isFirstLogin: false,
          isDuplicateLogin: true
        });
      } finally {
        // 테스트 후 정리
        const [user] = await db.select().from(users).where(eq(users.email, testUser2.email));
        if (user) {
          await sessionManager.removeSession(user.id);
          await db.delete(users).where(eq(users.email, testUser2.email));
        }
      }
    });

    it('잘못된 비밀번호로 로그인 실패해야 함', async () => {
      // 독립적인 테스트 사용자 생성
      const testUser3 = {
        email: 'wrong-password-test@test.com',
        password: 'Test1234',
        nickname: 'wrong-password-test'
      };

      const hashedPassword = await hashPassword(testUser3.password);
      await db.insert(users).values({
        email: testUser3.email,
        password: hashedPassword,
        nickname: testUser3.nickname,
        lastLoginAt: null
      });

      try {
        // 잘못된 비밀번호로 로그인 시도
        const response = await app.inject({
          method: 'POST',
          url: '/api/auth/login',
          payload: {
            email: testUser3.email,
            password: 'wrongpassword'
          }
        });

        expect(response.statusCode).toBe(400);
        expect(JSON.parse(response.payload)).toMatchObject({
          success: false,
          error: {
            message: AUTH_MESSAGES.ERROR.INVALID_CREDENTIALS
          }
        });
      } finally {
        // 테스트 후 정리
        await db.delete(users).where(eq(users.email, testUser3.email));
      }
    });

    it('존재하지 않는 이메일로 로그인 실패해야 함', async () => {
      const response = await app.inject({
        method: 'POST',
        url: '/api/auth/login',
        payload: {
          email: 'nonexistent@test.com',
          password: 'anypassword'
        }
      });

      expect(response.statusCode).toBe(400);
      expect(JSON.parse(response.payload)).toMatchObject({
        success: false,
        error: {
          message: AUTH_MESSAGES.ERROR.USER_NOT_FOUND
        }
      });
    });
  });

  describe('POST /api/auth/logout', () => {
    beforeEach(async () => {
      // 로그인을 통해 토큰 발급
      const hashedPassword = await hashPassword(testUser.password);
      await db.insert(users).values({
        email: testUser.email,
        password: hashedPassword,
        nickname: testUser.nickname,
        lastLoginAt: null  // 명시적으로 null 설정
      });

      const loginResponse = await app.inject({
        method: 'POST',
        url: '/api/auth/login',
        payload: {
          email: testUser.email,
          password: testUser.password
        }
      });

      const body = JSON.parse(loginResponse.payload);
      accessToken = body.accessToken;
      refreshToken = body.refreshToken;
    });

    afterEach(async () => {
      await db.delete(users).where(eq(users.email, testUser.email));
    });

    it('유효한 토큰으로 로그아웃 성공해야 함', async () => {
      const response = await app.inject({
        method: 'POST',
        url: '/api/auth/logout',
        headers: {
          authorization: `Bearer ${accessToken}`
        }
      });
      expect(response.statusCode).toBe(200);
      expect(JSON.parse(response.payload)).toMatchObject({
        success: true,
        message: expect.any(String)
      });
    });
  });

  describe('POST /api/auth/refresh', () => {
    beforeAll(async () => {
      // 로그인을 통해 토큰 발급
      const hashedPassword = await hashPassword(testUser.password);
      await db.insert(users).values({
        email: testUser.email,
        password: hashedPassword,
        nickname: testUser.nickname,
        lastLoginAt: null  // 명시적으로 null 설정
      });

      const loginResponse = await app.inject({
        method: 'POST',
        url: '/api/auth/login',
        payload: {
          email: testUser.email,
          password: testUser.password
        }
      });

      const body = JSON.parse(loginResponse.payload);
      accessToken = body.accessToken;
      refreshToken = body.refreshToken;
    });

    afterAll(async () => {
      await db.delete(users).where(eq(users.email, testUser.email));
    });

    it('만료된 리프레시 토큰으로 갱신 실패해야 함', async () => {
      const [user] = await db
        .select()
        .from(users)
        .where(eq(users.email, testUser.email));

      const expiredToken = (await server).jwt.sign(
        { id: user.id },
        { expiresIn: '0s' }
      );

      const response = await app.inject({
        method: 'POST',
        url: '/api/auth/refresh',
        payload: { refreshToken: expiredToken }
      });

      expect(response.statusCode).toBe(401);
    });

    it('리프레시 토큰 없이 갱신 요청 시 실패해야 함', async () => {
      const response = await app.inject({
        method: 'POST',
        url: '/api/auth/refresh',
        payload: {
          refreshToken: null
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

    it('로그아웃된 리프레시 토큰으로 갱신 실패해야 함', async () => {
      await app.inject({
        method: 'POST',
        url: '/api/auth/logout',
        headers: {
          'Authorization': `Bearer ${accessToken}`
        }
      });

      const response = await app.inject({
        method: 'POST',
        url: '/api/auth/refresh',
        payload: {
          refreshToken: refreshToken
        }
      });
      expect(JSON.parse(response.payload)).toMatchObject({
        success: false,
        error: {
          message: AUTH_MESSAGES.ERROR.INVALID_TOKEN,
          statusCode: 401
        }
      });
    });
  });


  describe('동시 로그인 테스트', () => {
    beforeEach(async () => {
      // 테스트용 사용자 생성
      const hashedPassword = await hashPassword(testUser.password);
      const [user] = await db.insert(users).values({
        email: testUser.email,
        password: hashedPassword,
        nickname: testUser.nickname,
        lastLoginAt: null  // 명시적으로 null 설정
      }).returning();
      userId = user.id;

      // PC에서 첫 번째 로그인
      const pcLoginResponse = await app.inject({
        method: 'POST',
        url: '/api/auth/login',
        payload: {
          email: testUser.email,
          password: testUser.password
        },
        headers: {
          'user-agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)'
        }
      });

      const pcBody = JSON.parse(pcLoginResponse.payload);
      accessToken = pcBody.accessToken;
      refreshToken = pcBody.refreshToken;

      // Redis 세션 확인
      const session = await sessionManager.getSession(userId);
    });

    afterEach(async () => {
      await db.delete(users).where(eq(users.email, testUser.email));
      await redisClient.flushAll();
    });

    it('다른 기기에서 로그인 시 자동으로 처리되고 기존 세션이 무효화되어야 함', async () => {
      // 모바일에서 두 번째 로그인 시도 (중복 로그인 - 자동 처리)
      const mobileLoginResponse = await app.inject({
        method: 'POST',
        url: '/api/auth/login',
        payload: {
          email: testUser.email,
          password: testUser.password
        },
        headers: {
          'user-agent': 'Mozilla/5.0 (iPhone; CPU iPhone OS 14_7_1 like Mac OS X)'
        }
      });

      expect(mobileLoginResponse.statusCode).toBe(200);
      const mobileLoginBody = JSON.parse(mobileLoginResponse.payload);

      expect(mobileLoginBody).toMatchObject({
        success: true,
        message: AUTH_MESSAGES.SUCCESS.LOGIN,
        accessToken: expect.any(String),
        refreshToken: expect.any(String),
        isFirstLogin: false,
        isDuplicateLogin: true
      });

      // PC 세션은 무효화되어야 함
      const newSession = await sessionManager.getSession(userId);
      expect(newSession).not.toBeNull();
      expect(newSession?.refreshToken).not.toBe(refreshToken);
      expect(newSession?.refreshToken).toBe(mobileLoginBody.refreshToken);
    });

    it('중복 로그인 후 PC에서 토큰 갱신 시도하면 실패해야 함', async () => {
      // 모바일에서 로그인 (중복 로그인 자동 처리)
      const mobileLoginResponse = await app.inject({
        method: 'POST',
        url: '/api/auth/login',
        payload: {
          email: testUser.email,
          password: testUser.password
        },
        headers: {
          'user-agent': 'Mozilla/5.0 (iPhone; CPU iPhone OS 14_7_1 like Mac OS X)'
        }
      });

      expect(mobileLoginResponse.statusCode).toBe(200);
      const mobileLoginBody = JSON.parse(mobileLoginResponse.payload);

      // PC에서 이전 토큰으로 갱신 시도 (실패해야 함)
      const refreshResponse = await app.inject({
        method: 'POST',
        url: '/api/auth/refresh',
        payload: {
          refreshToken
        }
      });

      expect(refreshResponse.statusCode).toBe(401);
      expect(JSON.parse(refreshResponse.payload)).toMatchObject({
        success: false,
        error: {
          message: AUTH_MESSAGES.ERROR.SESSION_EXPIRED,
          statusCode: 401
        }
      });

      // 새로운 모바일 세션 확인
      const newMobileSession = await sessionManager.getSession(userId);
      expect(newMobileSession).toMatchObject({
        refreshToken: mobileLoginBody.refreshToken,
        deviceInfo: {
          userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 14_7_1 like Mac OS X)'
        }
      });
    });


    it('로그아웃하면 Redis 세션이 삭제되어야 함', async () => {
      // 로그아웃 전 세션 확인
      const sessionBeforeLogout = await sessionManager.getSession(userId);

      // 로그아웃
      const logoutResponse = await app.inject({
        method: 'POST',
        url: '/api/auth/logout',
        headers: {
          authorization: `Bearer ${accessToken}`
        }
      });

      // Redis에서 세션이 삭제되었는지 확인
      const sessionAfterLogout = await sessionManager.getSession(userId);

      expect(logoutResponse.statusCode).toBe(200);
      expect(sessionAfterLogout).toBeNull();
    });

    it('유효하지 않은 세션으로 토큰 갱신을 시도하면 실패해야 함', async () => {

      // 세션 상태 확인
      const initialSession = await sessionManager.getSession(userId);

      // 세션 강제 삭제
      await sessionManager.removeSession(userId);


      // 세션 삭제 확인
      const sessionAfterRemoval = await sessionManager.getSession(userId);

      // 토큰 갱신 시도
      const refreshResponse = await app.inject({
        method: 'POST',
        url: '/api/auth/refresh',
        payload: {
          refreshToken
        }
      });

      expect(refreshResponse.statusCode).toBe(401);

      expect(refreshResponse.statusCode).toBe(401);
      expect(JSON.parse(refreshResponse.payload)).toMatchObject({
        success: false,
        error: {
          message: AUTH_MESSAGES.ERROR.INVALID_TOKEN,
          statusCode: 401
        }
      });
    });
  });

  describe('GET /api/signup/check-email', () => {
    const testEmail = 'checkemail@example.com';
    const testNickname = '이메일체크유저';

    beforeAll(async () => {
      // 테스트용 사용자 생성
      const hashedPassword = await hashPassword('TestPassword123!');
      await db.insert(users).values({
        email: testEmail,
        password: hashedPassword,
        nickname: testNickname
      });
    });

    afterAll(async () => {
      await db.delete(users).where(eq(users.email, testEmail));
    });

    it('사용 가능한 이메일 확인 시 성공해야 함', async () => {
      const response = await app.inject({
        method: 'GET',
        url: '/api/signup/check-email',
        query: {
          email: 'available@example.com'
        }
      });

      expect(response.statusCode).toBe(200);
      expect(JSON.parse(response.payload)).toMatchObject({
        success: true,
        available: true,
        message: AUTH_MESSAGES.SUCCESS.EMAIL_AVAILABLE
      });
    });

    it('중복된 이메일 확인 시 실패해야 함', async () => {
      const response = await app.inject({
        method: 'GET',
        url: '/api/signup/check-email',
        query: {
          email: testEmail
        }
      });

      expect(response.statusCode).toBe(200);
      expect(JSON.parse(response.payload)).toMatchObject({
        success: true,
        available: false,
        message: AUTH_MESSAGES.ERROR.DUPLICATE_EMAIL
      });
    });

    it('유효하지 않은 이메일 형식 시 실패해야 함', async () => {
      const response = await app.inject({
        method: 'GET',
        url: '/api/signup/check-email',
        query: {
          email: 'invalid-email'
        }
      });

      expect(response.statusCode).toBe(400);
      expect(JSON.parse(response.payload)).toMatchObject({
        success: false,
        error: {
          message: AUTH_MESSAGES.ERROR.INVALID_EMAIL
        }
      });
    });

    it('이메일 파라미터가 없으면 실패해야 함', async () => {
      const response = await app.inject({
        method: 'GET',
        url: '/api/signup/check-email'
      });

      expect(response.statusCode).toBe(400);
    });
  });

  describe('GET /api/signup/check-nickname', () => {
    const testEmail = 'checknickname@example.com';
    const testNickname = '닉네임체크유저';

    beforeAll(async () => {
      // 테스트용 사용자 생성
      const hashedPassword = await hashPassword('TestPassword123!');
      await db.insert(users).values({
        email: testEmail,
        password: hashedPassword,
        nickname: testNickname
      });
    });

    afterAll(async () => {
      await db.delete(users).where(eq(users.email, testEmail));
    });

    it('사용 가능한 닉네임 확인 시 성공해야 함', async () => {
      const response = await app.inject({
        method: 'GET',
        url: '/api/signup/check-nickname',
        query: {
          nickname: '사용가능한닉네임'
        }
      });

      expect(response.statusCode).toBe(200);
      expect(JSON.parse(response.payload)).toMatchObject({
        success: true,
        available: true,
        message: AUTH_MESSAGES.SUCCESS.NICKNAME_AVAILABLE
      });
    });

    it('중복된 닉네임 확인 시 실패해야 함', async () => {
      const response = await app.inject({
        method: 'GET',
        url: '/api/signup/check-nickname',
        query: {
          nickname: testNickname
        }
      });

      expect(response.statusCode).toBe(200);
      expect(JSON.parse(response.payload)).toMatchObject({
        success: true,
        available: false,
        message: AUTH_MESSAGES.ERROR.DUPLICATE_NICKNAME
      });
    });

    it('닉네임 파라미터가 없으면 실패해야 함', async () => {
      const response = await app.inject({
        method: 'GET',
        url: '/api/signup/check-nickname'
      });

      expect(response.statusCode).toBe(400);
    });

    it('빈 닉네임으로 요청 시 실패해야 함', async () => {
      const response = await app.inject({
        method: 'GET',
        url: '/api/signup/check-nickname',
        query: {
          nickname: ''
        }
      });

      expect(response.statusCode).toBe(400);
    });
  });

  describe('중복 로그인 시 타이머 자동 종료 테스트', () => {
    const timerTestUser = getTestUser('Timer');
    let timerTestUserId: string;
    let goalId: string;
    let timerId: string;

    beforeAll(async () => {
      // 테스트용 사용자 생성
      const hashedPassword = await hashPassword(timerTestUser.password);
      const [user] = await db.insert(users).values({
        email: timerTestUser.email,
        password: hashedPassword,
        nickname: timerTestUser.nickname,
        lastLoginAt: null
      }).returning();
      timerTestUserId = user.id;

      // 테스트용 목표 생성
      const [goal] = await db.insert(goals).values({
        userId: timerTestUserId,
        title: '테스트 목표',
        description: '타이머 테스트용 목표'
      }).returning();
      goalId = goal.id;

      // 테스트용 활성 타이머 생성
      const [timer] = await db.insert(timers).values({
        userId: timerTestUserId,
        goalId: goalId,
        startTime: new Date(),
        isActive: true,
        totalTime: 0
      }).returning();
      timerId = timer.id;
    });

    afterAll(async () => {
      await db.delete(timers).where(eq(timers.userId, timerTestUserId));
      await db.delete(goals).where(eq(goals.userId, timerTestUserId));
      await db.delete(users).where(eq(users.id, timerTestUserId));
      await redisClient.flushAll();
    });

    it('중복 로그인 시 진행 중인 타이머가 자동 종료되어야 함', async () => {
      // 첫 번째 기기에서 로그인
      const firstLoginResponse = await app.inject({
        method: 'POST',
        url: '/api/auth/login',
        payload: {
          email: timerTestUser.email,
          password: timerTestUser.password
        },
        headers: {
          'user-agent': 'first-device'
        }
      });

      expect(firstLoginResponse.statusCode).toBe(200);

      // 활성 타이머 확인
      const [activeTimer] = await db
        .select()
        .from(timers)
        .where(eq(timers.id, timerId));

      expect(activeTimer.isActive).toBe(true);

      // 두 번째 기기에서 로그인 (중복 로그인 자동 처리)
      const secondLoginResponse = await app.inject({
        method: 'POST',
        url: '/api/auth/login',
        payload: {
          email: timerTestUser.email,
          password: timerTestUser.password
        },
        headers: {
          'user-agent': 'second-device'
        }
      });

      expect(secondLoginResponse.statusCode).toBe(200);
      const secondLoginBody = JSON.parse(secondLoginResponse.payload);
      expect(secondLoginBody.isDuplicateLogin).toBe(true);

      // 타이머가 자동 종료되었는지 확인
      const [stoppedTimer] = await db
        .select()
        .from(timers)
        .where(eq(timers.id, timerId));

      expect(stoppedTimer.isActive).toBe(false);
      expect(stoppedTimer.endTime).not.toBeNull();
    });
  });
});