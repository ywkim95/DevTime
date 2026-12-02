import { app } from '../setup';
import { db } from '../../src/config/database';
import { users } from '../../src/db/schema/users';
import { profiles } from '../../src/db/schema/profiles';
import { techStacks } from '../../src/db/schema/tech-stacks';
import { profileTechStacks } from '../../src/db/schema/profile-tech-stacks';
import { hashPassword } from '../../src/utils/password';
import { eq } from 'drizzle-orm';

describe('Profile API 통합 테스트', () => {
  const testUser = {
    email: 'usertest@example.com',
    password: 'userTest12!@',
    nickname: '유저테스트'
  };

  const testProfile = {
    career: '0 - 3년',
    purpose: '취업 준비',  // 기본 purpose
    goal: 'React와 TypeScript를 마스터해서 시니어 프론트엔드 개발자가 되기',
    techStacks: ['JavaScript', 'React']
  };

  const testProfileWithCustomPurpose = {
    career: '4 - 7년',
    purpose: {            // 기타 purpose
      type: '기타',
      detail: '프리랜서 준비'
    },
    goal: '마이크로서비스 아키텍처를 이해하고 백엔드 아키텍트로 성장하기',
    techStacks: ['TypeScript', 'React']
  };

  let accessToken: string;
  let userId: string;

  beforeAll(async () => {
    // 테스트용 사용자 생성
    const hashedPassword = await hashPassword(testUser.password);
    const [user] = await db.insert(users).values({
      email: testUser.email,
      password: hashedPassword,
      nickname: testUser.nickname
    }).returning();
    userId = user.id;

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

    // 기술 스택 데이터 추가
    await db.insert(techStacks).values([
      { name: 'JavaScript' },
      { name: 'TypeScript' },
      { name: 'React' }
    ]);
  });

  afterAll(async () => {
    await db.delete(profileTechStacks);
    await db.delete(profiles);
    await db.delete(techStacks);
    await db.delete(users);
  });

  describe('GET /api/profile', () => {
    it('프로필이 없을 때 profile 필드가 없어야 함', async () => {
      // 프로필이 없는 상태에서 조회
      const response = await app.inject({
        method: 'GET',
        url: '/api/profile',
        headers: {
          authorization: `Bearer ${accessToken}`
        }
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.payload);
      expect(body).toMatchObject({
        email: testUser.email,
        nickname: testUser.nickname
      });
      expect(body.profile).toBeUndefined();
    });

    it('프로필이 있을 때 정보 조회 성공해야 함', async () => {
      // 프로필 생성
      const createResponse = await app.inject({
        method: 'POST',
        url: '/api/profile',
        headers: {
          authorization: `Bearer ${accessToken}`
        },
        payload: testProfile
      });

      expect(createResponse.statusCode).toBe(200);

      // 프로필 조회
      const response = await app.inject({
        method: 'GET',
        url: '/api/profile',
        headers: {
          authorization: `Bearer ${accessToken}`
        }
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.payload);
      expect(body).toMatchObject({
        email: testUser.email,
        nickname: testUser.nickname
      });
      expect(body.profile).toMatchObject({
        career: testProfile.career,
        purpose: testProfile.purpose,
        goal: testProfile.goal,
        techStacks: testProfile.techStacks
      });

      // 정리
      await db.delete(profileTechStacks);
      await db.delete(profiles);
    });

    it('인증되지 않은 요청은 실패해야 함', async () => {
      const response = await app.inject({
        method: 'GET',
        url: '/api/profile'
      });

      expect(response.statusCode).toBe(401);
    });
  });

  describe('POST /api/profile', () => {
    afterEach(async () => {
      await db.delete(profileTechStacks);
      await db.delete(profiles);
    });

    it('기본 goal로 프로필 생성 성공해야 함', async () => {
      const response = await app.inject({
        method: 'POST',
        url: '/api/profile',
        headers: {
          authorization: `Bearer ${accessToken}`
        },
        payload: testProfile
      });

      expect(response.statusCode).toBe(200);
      expect(JSON.parse(response.payload)).toMatchObject({
        success: true,
        message: '프로필이 성공적으로 저장되었습니다.'
      });

      // DB에 저장된 데이터 확인
      const [savedProfile] = await db
        .select()
        .from(profiles)
        .where(eq(profiles.userId, userId));
      expect(savedProfile.career).toBe(testProfile.career);
      expect(savedProfile.purpose).toBe(testProfile.purpose);
    });

    it('기타 purpose로 프로필 생성 성공해야 함', async () => {
      const response = await app.inject({
        method: 'POST',
        url: '/api/profile',
        headers: {
          authorization: `Bearer ${accessToken}`
        },
        payload: testProfileWithCustomPurpose
      });

      expect(response.statusCode).toBe(200);

      // DB에 저장된 데이터 확인
      const [savedProfile] = await db
        .select()
        .from(profiles)
        .where(eq(profiles.userId, userId));

      expect(savedProfile.career).toBe(testProfileWithCustomPurpose.career);
      expect(savedProfile.purpose).toEqual(testProfileWithCustomPurpose.purpose);
    });

    it('경력 없음으로 프로필 생성 성공해야 함', async () => {
      const response = await app.inject({
        method: 'POST',
        url: '/api/profile',
        headers: {
          authorization: `Bearer ${accessToken}`
        },
        payload: {
          ...testProfile,
          career: '경력 없음'
        }
      });

      expect(response.statusCode).toBe(200);
      expect(JSON.parse(response.payload)).toMatchObject({
        success: true,
        message: '프로필이 성공적으로 저장되었습니다.'
      });

      // DB에 저장된 데이터 확인
      const [savedProfile] = await db
        .select()
        .from(profiles)
        .where(eq(profiles.userId, userId));

      expect(savedProfile.career).toBe('경력 없음');
    });

    it('잘못된 경력 구간으로 요청 시 실패해야 함', async () => {
      const response = await app.inject({
        method: 'POST',
        url: '/api/profile',
        headers: {
          authorization: `Bearer ${accessToken}`
        },
        payload: {
          ...testProfile,
          career: '잘못된 경력'  // enum에 없는 값
        }
      });

      expect(response.statusCode).toBe(400);
    });

  });

  describe('PUT /api/profile', () => {
    beforeEach(async () => {
      // 프로필 생성
      await app.inject({
        method: 'POST',
        url: '/api/profile',
        headers: {
          authorization: `Bearer ${accessToken}`
        },
        payload: testProfile
      });
    });

    it('purpose를 기타로 수정 성공해야 함', async () => {
      const response = await app.inject({
        method: 'PUT',
        url: '/api/profile',
        headers: {
          authorization: `Bearer ${accessToken}`
        },
        payload: {
          purpose: {
            type: '기타',
            detail: '프리랜서 준비'
          }
        }
      });

      expect(response.statusCode).toBe(200);

      // 변경된 정보 확인
      const userResponse = await app.inject({
        method: 'GET',
        url: '/api/profile',
        headers: {
          authorization: `Bearer ${accessToken}`
        }
      });

      const userData = JSON.parse(userResponse.payload);
      expect(userData.profile.purpose).toEqual({
        type: '기타',
        detail: '프리랜서 준비'
      });
    });

    it('goal을 기본 옵션으로 수정 성공해야 함', async () => {
      const response = await app.inject({
        method: 'PUT',
        url: '/api/profile',
        headers: {
          authorization: `Bearer ${accessToken}`
        },
        payload: {
          purpose: '이직 준비'
        }
      });

      expect(response.statusCode).toBe(200);

      // 변경된 정보 확인
      const userResponse = await app.inject({
        method: 'GET',
        url: '/api/profile',
        headers: {
          authorization: `Bearer ${accessToken}`
        }
      });

      const userData = JSON.parse(userResponse.payload);
      expect(userData.profile.purpose).toBe('이직 준비');
    });

    it('프로필 정보 수정 성공해야 함', async () => {
      const response = await app.inject({
        method: 'PUT',
        url: '/api/profile',
        headers: {
          authorization: `Bearer ${accessToken}`
        },
        payload: {
          nickname: '새닉네임',
          career: '4 - 7년',
          purpose: '이직 준비',
          techStacks: ['TypeScript', 'React']
        }
      });

      expect(response.statusCode).toBe(200);
      expect(JSON.parse(response.payload)).toMatchObject({
        success: true,
        message: '프로필이 성공적으로 수정되었습니다.'
      });

      // 변경된 정보 확인
      const userResponse = await app.inject({
        method: 'GET',
        url: '/api/profile',
        headers: {
          authorization: `Bearer ${accessToken}`
        }
      });

      const userData = JSON.parse(userResponse.payload);
      expect(userData.nickname).toBe('새닉네임');
      expect(userData.profile.career).toBe('4 - 7년');
      expect(userData.profile.purpose).toBe('이직 준비');
      expect(userData.profile.goal).toBe('React와 TypeScript를 마스터해서 시니어 프론트엔드 개발자가 되기');
      expect(userData.profile.techStacks).toEqual(['TypeScript', 'React']);
    });

    it('goal 수정 성공해야 함', async () => {
      const response = await app.inject({
        method: 'PUT',
        url: '/api/profile',
        headers: {
          authorization: `Bearer ${accessToken}`
        },
        payload: {
          goal: '새로운 목표: 풀스택 개발자로 성장하기'
        }
      });

      expect(response.statusCode).toBe(200);

      // 변경된 정보 확인
      const userResponse = await app.inject({
        method: 'GET',
        url: '/api/profile',
        headers: {
          authorization: `Bearer ${accessToken}`
        }
      });

      const userData = JSON.parse(userResponse.payload);
      expect(userData.profile.goal).toBe('새로운 목표: 풀스택 개발자로 성장하기');
    });

    it('존재하지 않는 기술 스택으로 수정 시 실패해야 함', async () => {
      const response = await app.inject({
        method: 'PUT',
        url: '/api/profile',
        headers: {
          authorization: `Bearer ${accessToken}`
        },
        payload: {
          techStacks: ['존재하지않는기술']
        }
      });

      expect(response.statusCode).toBe(400);
    });

    it('중복된 닉네임으로 수정 시 실패해야 함', async () => {
      // 다른 사용자 생성
      await db.insert(users).values({
        email: 'other@example.com',
        password: await hashPassword('Test12!@'),
        nickname: '중복닉네임'
      });

      const response = await app.inject({
        method: 'PUT',
        url: '/api/profile',
        headers: {
          authorization: `Bearer ${accessToken}`
        },
        payload: {
          nickname: '중복닉네임'
        }
      });

      expect(response.statusCode).toBe(400);
    });
  });

}); 