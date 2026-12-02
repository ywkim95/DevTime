import { FastifyInstance } from 'fastify';
import { db } from '../../config/database';
import { profiles } from '../../db/schema/profiles';
import { ValidationError } from '../../utils/custom-errors';
import { eq, inArray } from 'drizzle-orm';
import { techStacks } from '../../db/schema/tech-stacks';
import { users } from '../../db/schema/users';
import { hashPassword } from '../../utils/password';
import { profileTechStacks } from '../../db/schema/profile-tech-stacks';
import { CreateProfileSchema, GetProfileSchema, UpdateProfileSchema } from './profile.schema';
import { JWTPayload } from '../../types/auth';

export async function profileRoutes(server: FastifyInstance) {
  server.post('/api/profile', {
    schema: CreateProfileSchema,
    preValidation: async (request, reply) => {
      await server.authenticate(request, reply);
    }
  }, async (request, reply) => {
    const { career, purpose, goal, techStacks: techStackNames, profileImage } = request.body as {
      career: string;
      purpose: string;
      goal?: string;
      techStacks: string[];
      profileImage?: string;
    };

    const { id: userId } = request.user as JWTPayload;

    // 트랜잭션으로 변경하여 일관성 보장
    await db.transaction(async (tx) => {
      // 이미 프로필이 있는지 확인
      const existingProfile = await tx
        .select()
        .from(profiles)
        .where(eq(profiles.userId, userId))
        .limit(1);

      if (existingProfile.length > 0) {
        throw new ValidationError('이미 프로필이 존재합니다.');
      }

      // 기술 스택 유효성 검사
      const existingTechStacks = await tx
        .select()
        .from(techStacks)
        .where(inArray(techStacks.name, techStackNames));

      if (existingTechStacks.length !== techStackNames.length) {
        throw new ValidationError('존재하지 않는 기술 스택이 포함되어 있습니다.');
      }

      // 프로필 생성
      const [profile] = await tx.insert(profiles).values({
        userId,
        career,
        purpose,
        goal,
        profileImage
      }).returning();

      // 기술 스택 연결 정보 생성
      await Promise.all(
        existingTechStacks.map(techStack =>
          tx.insert(profileTechStacks).values({
            profileId: profile.id,
            techStackId: techStack.id
          })
        )
      );
    });

    return reply.status(200).send({
      success: true,
      message: '프로필이 성공적으로 저장되었습니다.'
    });
  });

  // 회원 정보 조회
  server.get('/api/profile', {
    schema: GetProfileSchema,
    preValidation: async (request, reply) => {
      await server.authenticate(request, reply);
    }
  }, async (request) => {
    const { id: userId } = request.user as JWTPayload;

    // 사용자 정보 조회
    const [user] = await db
      .select({
        email: users.email,
        nickname: users.nickname
      })
      .from(users)
      .where(eq(users.id, userId));

    if (!user) {
      throw new ValidationError('사용자를 찾을 수 없습니다.');
    }

    // 프로필 정보 조회
    const [profile] = await db
      .select()
      .from(profiles)
      .where(eq(profiles.userId, userId));

    // 기술 스택 조회
    const userTechStacks = profile ? await db
      .select({
        name: techStacks.name
      })
      .from(profileTechStacks)
      .innerJoin(techStacks, eq(profileTechStacks.techStackId, techStacks.id))
      .where(eq(profileTechStacks.profileId, profile.id)) : [];

    if (profile) {
      return {
        email: user.email,
        nickname: user.nickname,
        profile: {
          career: profile.career,
          purpose: profile.purpose,
          goal: profile.goal,
          techStacks: userTechStacks.map(t => t.name),
          profileImage: profile.profileImage
        }
      };
    }

    return {
      email: user.email,
      nickname: user.nickname
    };
  });

  // 회원 정보 수정
  server.put('/api/profile', {
    schema: UpdateProfileSchema,
    preValidation: async (request, reply) => {
      await server.authenticate(request, reply);
    }
  }, async (request, reply) => {
    const { id: userId } = request.user as JWTPayload;
    const {
      nickname,
      career,
      purpose,
      goal,
      techStacks: newTechStacks,
      profileImage,
      password
    } = request.body as {
      nickname?: string;
      career?: string;
      purpose?: string;
      goal: string;
      techStacks?: string[];
      profileImage?: string;
      password?: string;
    };

    // 트랜잭션 시작
    await db.transaction(async (tx) => {
      // 닉네임이나 비밀번호 변경
      if (nickname || password) {
        const updateData: any = {};

        if (nickname) {
          // 닉네임 중복 체크
          const [existingNickname] = await tx
            .select()
            .from(users)
            .where(eq(users.nickname, nickname))
            .limit(1);

          if (existingNickname) {
            throw new ValidationError('이미 사용 중인 닉네임입니다.');
          }
          updateData.nickname = nickname;
        }

        if (password) {
          updateData.password = await hashPassword(password);
        }

        await tx
          .update(users)
          .set(updateData)
          .where(eq(users.id, userId));
      }

      // 프로필 정보 수정
      if (career || purpose || goal || profileImage || newTechStacks) {
        const [profile] = await tx
          .select()
          .from(profiles)
          .where(eq(profiles.userId, userId));

        if (!profile) {
          throw new ValidationError('프로필이 존재하지 않습니다.');
        }

        // 프로필 정보 업데이트
        const updateData: any = {
          updatedAt: new Date()
        };

        if (career) updateData.career = career;
        if (purpose) updateData.purpose = purpose;
        if (goal) updateData.goal = goal;
        if (profileImage) updateData.profileImage = profileImage;

        await tx
          .update(profiles)
          .set(updateData)
          .where(eq(profiles.id, profile.id));

        // 기술 스택 업데이트
        if (newTechStacks) {
          // 기존 기술 스택 삭제
          await tx
            .delete(profileTechStacks)
            .where(eq(profileTechStacks.profileId, profile.id));

          // 새로운 기술 스택 추가
          const techStackRows = await tx
            .select()
            .from(techStacks)
            .where(inArray(techStacks.name, newTechStacks));

          if (techStackRows.length !== newTechStacks.length) {
            throw new ValidationError('존재하지 않는 기술 스택이 포함되어 있습니다.');
          }

          await Promise.all(
            techStackRows.map(techStack =>
              tx.insert(profileTechStacks).values({
                profileId: profile.id,
                techStackId: techStack.id
              })
            )
          );
        }
      }
    });

    return reply.send({
      success: true,
      message: '프로필이 성공적으로 수정되었습니다.'
    });
  });

} 