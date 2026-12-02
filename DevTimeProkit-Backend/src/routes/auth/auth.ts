import { FastifyInstance } from 'fastify';
import { SignupSchema, LoginSchema, LogoutSchema, RefreshSchema, CheckEmailSchema, CheckNicknameSchema } from './auth.schema';
import { ValidationError, DuplicateError } from '../../utils/custom-errors';
import { db } from '../../config/database';
import { users } from '../../db/schema/users';
import { eq } from 'drizzle-orm';
import { AUTH_MESSAGES } from '../../constants/error-messages';
import { validateEmail, validatePassword } from "../../utils/auth-validator"
import { config } from '../../config/index';
import { hashPassword, comparePassword } from '../../utils/password';
import { generateTokens } from '../../utils/jwt';
import { sessionManager } from '../../config/redis';
import { stopActiveTimerIfExists } from '../../utils/timer-utils';
import { parseUserAgent, maskIPAddress, formatLastLoginDate } from '../../utils/device-utils';

export async function authRoutes(server: FastifyInstance) {
  // 1. 회원가입
  server.post('/api/signup', {
    schema: SignupSchema,
  }, async (request, reply) => {
    const { email, nickname, password, confirmPassword } = request.body as {
      email: string;
      nickname: string;
      password: string;
      confirmPassword: string;
    };

    // 이메일 유효성 검사
    if (!validateEmail(email)) {
      throw new ValidationError(AUTH_MESSAGES.ERROR.INVALID_EMAIL);
    }

    // 비밀번호 확인
    if (password !== confirmPassword) {
      throw new ValidationError(AUTH_MESSAGES.ERROR.PASSWORD_MISMATCH);
    }

    // 비밀번호 유효성 검사
    if (!validatePassword(password)) {
      throw new ValidationError(AUTH_MESSAGES.ERROR.INVALID_PASSWORD);
    }

    // 이메일과 닉네임 중복 검사
    const [existingEmail, existingNickname] = await Promise.all([
      db.select().from(users).where(eq(users.email, email)),
      db.select().from(users).where(eq(users.nickname, nickname))
    ]);

    if (existingEmail.length && existingNickname.length) {
      throw new DuplicateError(AUTH_MESSAGES.ERROR.DUPLICATE_BOTH);
    }

    if (existingEmail.length) {
      throw new DuplicateError(AUTH_MESSAGES.ERROR.DUPLICATE_EMAIL);
    }

    if (existingNickname.length) {
      throw new DuplicateError(AUTH_MESSAGES.ERROR.DUPLICATE_NICKNAME);
    }

    // 비밀번호 해시화
    const hashedPassword = await hashPassword(password);

    // 사용자 정보 저장
    await db.insert(users).values({
      email,
      nickname,
      password: hashedPassword
    });

    return reply.status(201).send({
      success: true,
      message: AUTH_MESSAGES.SUCCESS.SIGNUP
    });
  });

  // 2. 로그인
  server.post('/api/auth/login', {
    schema: LoginSchema,
  }, async (request, reply) => {
    const { email, password } = request.body as {
      email: string;
      password: string;
    };

    // 사용자 조회
    const [user] = await db
      .select()
      .from(users)
      .where(eq(users.email, email))
      .limit(1);

    if (!user) {
      throw new ValidationError(AUTH_MESSAGES.ERROR.USER_NOT_FOUND);
    }

    // 비밀번호 검증
    const isValidPassword = await comparePassword(password, user.password);
    if (!isValidPassword) {
      throw new ValidationError(AUTH_MESSAGES.ERROR.INVALID_CREDENTIALS);
    }

    // 기존 세션 확인
    const existingSession = await sessionManager.getSession(user.id);
    const isDuplicateLogin = !!existingSession;

    // 중복 로그인인 경우 진행 중인 타이머 종료
    if (isDuplicateLogin) {
      await stopActiveTimerIfExists(user.id);
    }

    // isFirstLogin 여부 확인
    const isFirstLogin = !user.lastLoginAt;

    // JWT 토큰 생성
    const { accessToken, refreshToken } = await generateTokens(server, user.id);

    // 기존 세션 무효화 (중복 로그인인 경우)
    if (isDuplicateLogin) {
      await sessionManager.invalidateAllSessions(user.id);
    }

    // 새로운 세션 저장
    await sessionManager.setSession(user.id, refreshToken, {
      userAgent: request.headers['user-agent'],
      ip: request.ip,
      lastLoginAt: new Date().toISOString()
    });

    // refreshToken과 lastLoginAt 업데이트
    await db
      .update(users)
      .set({
        refreshToken,
        lastLoginAt: new Date(),
        updatedAt: new Date()
      })
      .where(eq(users.id, user.id));

    return reply.status(200).send({
      success: true,
      message: AUTH_MESSAGES.SUCCESS.LOGIN,
      accessToken,
      refreshToken,
      isFirstLogin,
      isDuplicateLogin
    });
  });

  // 3. 로그아웃
  server.post('/api/auth/logout', {
    schema: LogoutSchema,
    preValidation: async (request, reply) => {
      await server.authenticate(request, reply);
    }
  }, async (request, reply) => {
    // authenticate 데코레이터가 토큰 검증 및 request.user 설정을 완료함
    const user = request.user as { id: string };

    // DB에서 사용자 조회 (필요한 경우)
    // 로그아웃 시에는 사실 사용자 정보가 크게 필요하지 않을 수 있으나, 기존 로직 유지
    const [dbUser] = await db.select().from(users).where(eq(users.id, user.id));

    if (!dbUser?.refreshToken) {
      throw new ValidationError(AUTH_MESSAGES.ERROR.ALREADY_LOGGED_OUT, 400);
    }

    // Redis 세션 삭제
    await sessionManager.removeSession(user.id);

    // DB에서 refreshToken 제거
    await db.update(users).set({ refreshToken: null }).where(eq(users.id, user.id));

    return reply.status(200).send({
      success: true,
      message: AUTH_MESSAGES.SUCCESS.LOGOUT
    });
  });

  // 4. 토큰 갱신
  server.post('/api/auth/refresh', {
    schema: RefreshSchema,
  }, async (request, reply) => {
    const { refreshToken } = request.body as {
      refreshToken: string;
    };

    if (!refreshToken) {
      throw new ValidationError(AUTH_MESSAGES.ERROR.UNAUTHORIZED, 401);
    }

    const decoded = server.jwt.verify<{ id: string; deviceId: string; iat: number; exp: number }>(refreshToken);

    // DB에서 사용자 확인
    const [user] = await db.select().from(users).where(eq(users.id, decoded.id));

    // Redis에서 세션 검증 (다른 기기 로그인 확인)
    const session = await sessionManager.getSession(decoded.id);

    // 세션이 없는 경우
    if (!session) {
      throw new ValidationError(AUTH_MESSAGES.ERROR.INVALID_TOKEN, 401);
    }

    // 토큰이 일치하지 않는 경우 (다른 기기에서 로그인)
    if (session.refreshToken !== refreshToken) {
      throw new ValidationError(AUTH_MESSAGES.ERROR.SESSION_EXPIRED, 401);
    }

    if (!user?.refreshToken || user.refreshToken !== refreshToken) {
      throw new ValidationError(AUTH_MESSAGES.ERROR.INVALID_TOKEN, 401);
    }

    const accessToken = await reply.jwtSign(
      {
        id: user.id,
        email: user.email,
        nickname: user.nickname
      },
      { expiresIn: config.jwt.accessTokenExpiresIn }
    );

    return reply.status(200).send({
      success: true,
      accessToken
    });
  });

  // 5. 이메일 중복 확인
  server.get('/api/signup/check-email', {
    schema: CheckEmailSchema,
  }, async (request, reply) => {
    const { email } = request.query as { email: string };

    // 이메일 유효성 검사
    if (!validateEmail(email)) {
      throw new ValidationError(AUTH_MESSAGES.ERROR.INVALID_EMAIL);
    }

    // 이메일 중복 검사
    const [existingEmail] = await db
      .select()
      .from(users)
      .where(eq(users.email, email))
      .limit(1);

    const isAvailable = !existingEmail;

    return reply.status(200).send({
      success: true,
      available: isAvailable,
      message: isAvailable
        ? AUTH_MESSAGES.SUCCESS.EMAIL_AVAILABLE
        : AUTH_MESSAGES.ERROR.DUPLICATE_EMAIL
    });
  });

  // 6. 닉네임 중복 확인
  server.get('/api/signup/check-nickname', {
    schema: CheckNicknameSchema,
  }, async (request, reply) => {
    const { nickname } = request.query as { nickname: string };

    // 닉네임 유효성 검사
    if (!nickname || nickname.trim() === '') {
      throw new ValidationError('닉네임을 입력해주세요.');
    }

    // 닉네임 중복 검사
    const [existingNickname] = await db
      .select()
      .from(users)
      .where(eq(users.nickname, nickname))
      .limit(1);

    const isAvailable = !existingNickname;

    return reply.status(200).send({
      success: true,
      available: isAvailable,
      message: isAvailable
        ? AUTH_MESSAGES.SUCCESS.NICKNAME_AVAILABLE
        : AUTH_MESSAGES.ERROR.DUPLICATE_NICKNAME
    });
  });
}