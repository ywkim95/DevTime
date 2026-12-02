import { describe, it, expect, beforeAll, afterAll } from '@jest/globals';
import { FastifyInstance } from 'fastify';
import { buildServer } from '../../src/server';
import { db } from '../../src/config/database';
import { users } from '../../src/db/schema/users';
import { profiles } from '../../src/db/schema/profiles';
import { timers } from '../../src/db/schema/timers';
import { profileTechStacks } from '../../src/db/schema/profile-tech-stacks';
import { techStacks } from '../../src/db/schema/tech-stacks';
import { hashPassword } from '../../src/utils/password';
import { goals } from '../../src/db/schema/goals';
import { eq } from 'drizzle-orm';

describe('랭킹 API', () => {
  let server: FastifyInstance;
  let testUsers: Array<{ id: string; nickname: string }> = [];
  let accessToken: string;

  beforeAll(async () => {
    server = await buildServer();

    // 기존 테스트 데이터 정리
    await db.delete(timers);
    await db.delete(goals);
    await db.delete(profileTechStacks);
    await db.delete(profiles);
    await db.delete(users);
    await db.delete(techStacks);

    // 테스트 사용자 생성
    const usersData = [
      { nickname: 'user1', studyTime: 3600, studyDays: 1 },  // 1시간, 1일
      { nickname: 'user2', studyTime: 7200, studyDays: 2 },  // 2시간, 2일
      { nickname: 'user3', studyTime: 10800, studyDays: 3 }, // 3시간, 3일
      { nickname: 'user4', studyTime: 14400, studyDays: 2 }, // 4시간, 2일
      { nickname: 'user5', studyTime: 18000, studyDays: 4 }  // 5시간, 4일
    ];

    for (const userData of usersData) {
      // 사용자 생성 (고유한 이메일 사용)
      const [user] = await db
        .insert(users)
        .values({
          email: `${userData.nickname}_${Date.now()}@test.com`,
          nickname: userData.nickname,
          password: await hashPassword('password123!')
        })
        .returning();

      testUsers.push(user);

      // 프로필 생성
      const [profile] = await db
        .insert(profiles)
        .values({
          userId: user.id,
          career: '주니어',
          purpose: '취업 준비',
          goal: '열심히 공부하기',
          profileImage: `https://example.com/${user.nickname}.jpg`
        })
        .returning();

      // 목표 생성
      const [goal] = await db
        .insert(goals)
        .values({
          userId: user.id,
          title: '프로그래밍 공부하기',
          description: '매일 꾸준히 공부하기',
          isCompleted: false
        })
        .returning();

      // 기술 스택 생성 및 연결
      const [techStack] = await db
        .insert(techStacks)
        .values({ name: `${userData.nickname}-tech` })
        .returning();

      await db
        .insert(profileTechStacks)
        .values({
          profileId: profile.id,
          techStackId: techStack.id
        });

      // 타이머 기록 생성
      const now = new Date();
      for (let i = 0; i < userData.studyDays; i++) {
        await db
          .insert(timers)
          .values({
            userId: user.id,
            goalId: goal.id,
            startTime: new Date(now.getTime() - (i * 24 * 60 * 60 * 1000)),
            endTime: new Date(now.getTime() - (i * 24 * 60 * 60 * 1000) + userData.studyTime * 1000),
            totalTime: userData.studyTime,
            isActive: false
          });
      }
    }

    accessToken = server.jwt.sign({ id: testUsers[0].id });
  });

  afterAll(async () => {
    await db.delete(timers);
    await db.delete(goals);
    await db.delete(profileTechStacks);
    await db.delete(profiles);
    await db.delete(techStacks);
    await db.delete(users);
    await server.close();
  });

  describe('GET /api/rankings', () => {
    it('총 학습 시간 기준으로 정렬된 랭킹을 반환해야 함', async () => {
      const response = await server.inject({
        method: 'GET',
        url: '/api/rankings?sortBy=total',
        headers: {
          Authorization: `Bearer ${accessToken}`
        }
      });

      expect(response.statusCode).toBe(200);
      const result = JSON.parse(response.payload);

      expect(result.success).toBe(true);
      expect(result.data.rankings).toHaveLength(5);
      expect(result.data.pagination.totalItems).toBe(5);

      // 총 학습 시간 순으로 정렬되었는지 확인
      const totalTimes = result.data.rankings.map((r: any) => r.totalStudyTime);
      expect(totalTimes).toEqual([...totalTimes].sort((a, b) => b - a));
    });
    it('평균 학습 시간 기준으로 정렬된 랭킹을 반환해야 함', async () => {
      const response = await server.inject({
        method: 'GET',
        url: '/api/rankings?sortBy=avg',
        headers: {
          Authorization: `Bearer ${accessToken}`
        }
      });

      expect(response.statusCode).toBe(200);
      const result = JSON.parse(response.payload);

      expect(result.success).toBe(true);
      expect(result.data.rankings).toHaveLength(5);

      // 평균 학습 시간 순으로 정렬되었는지 확인
      const avgTimes = result.data.rankings.map((r: any) => r.averageStudyTime);
      expect(avgTimes).toEqual([...avgTimes].sort((a, b) => b - a));
    });

    it('페이지네이션이 올바르게 동작해야 함', async () => {
      const response = await server.inject({
        method: 'GET',
        url: '/api/rankings?page=1&limit=2',
        headers: {
          Authorization: `Bearer ${accessToken}`
        }
      });

      expect(response.statusCode).toBe(200);
      const result = JSON.parse(response.payload);

      expect(result.success).toBe(true);
      expect(result.data.rankings).toHaveLength(2);
      expect(result.data.pagination).toEqual({
        currentPage: 1,
        totalPages: 3,
        totalItems: 5,
        hasNext: true,
        hasPrev: false
      });
    });

    it('사용자 프로필과 기술 스택 정보를 포함해야 함', async () => {
      const response = await server.inject({
        method: 'GET',
        url: '/api/rankings',
        headers: {
          Authorization: `Bearer ${accessToken}`
        }
      });

      expect(response.statusCode).toBe(200);
      const result = JSON.parse(response.payload);

      const firstRanking = result.data.rankings[0];
      expect(firstRanking).toHaveProperty('profile');
      expect(firstRanking.profile).toHaveProperty('career');
      expect(firstRanking.profile).toHaveProperty('purpose');
      expect(firstRanking.profile).toHaveProperty('profileImage');
      expect(firstRanking.profile).toHaveProperty('techStacks');
      expect(Array.isArray(firstRanking.profile.techStacks)).toBe(true);
    });

    it('인증되지 않은 요청은 401 에러를 반환해야 함', async () => {
      const response = await server.inject({
        method: 'GET',
        url: '/api/rankings'
      });

      expect(response.statusCode).toBe(401);
    });

    it('프로필이 없는 사용자는 랭킹에서 제외되어야 함', async () => {
      // 프로필 없는 사용자 생성
      const [userWithoutProfile] = await db
        .insert(users)
        .values({
          email: `no_profile_${Date.now()}@test.com`,
          nickname: 'userWithoutProfile',
          password: await hashPassword('password123!')
        })
        .returning();

      // 타이머 기록 생성 (높은 학습 시간)
      const [goal] = await db
        .insert(goals)
        .values({
          userId: userWithoutProfile.id,
          title: '프로그래밍 공부하기'
        })
        .returning();

      await db
        .insert(timers)
        .values({
          userId: userWithoutProfile.id,
          goalId: goal.id,
          startTime: new Date(),
          endTime: new Date(Date.now() + 20000 * 1000),  // 매우 긴 학습 시간
          totalTime: 20000,  // 기존 최대 시간(5시간)보다 훨씬 큰 값
          isActive: false
        });

      // 랭킹 조회
      const response = await server.inject({
        method: 'GET',
        url: '/api/rankings',
        headers: {
          Authorization: `Bearer ${accessToken}`
        }
      });

      expect(response.statusCode).toBe(200);
      const result = JSON.parse(response.payload);

      // 프로필 없는 사용자가 제외되었는지 확인
      expect(result.data.rankings.some((r: any) => r.userId === userWithoutProfile.id)).toBe(false);
      expect(result.data.rankings.length).toBe(5);  // 기존 사용자 5명만 포함

      // 정리
      await db.delete(timers).where(eq(timers.userId, userWithoutProfile.id));
      await db.delete(goals).where(eq(goals.userId, userWithoutProfile.id));
      await db.delete(users).where(eq(users.id, userWithoutProfile.id));
    });
  });
});