import { FastifyInstance } from 'fastify';
import { desc, eq, sql, count, inArray } from 'drizzle-orm';
import { users } from '../../db/schema/users';
import { timers } from '../../db/schema/timers';
import { profiles } from '../../db/schema/profiles';
import { profileTechStacks } from '../../db/schema/profile-tech-stacks';
import { techStacks } from '../../db/schema/tech-stacks';
import { SortBy, RankingQuery, GetRankingsSchema } from './ranking.schema';
import { db } from '../../config/database';

type RankingResult = {
  userId: string;
  nickname: string;
  totalStudyTime: number;
  studyDays: number;
  career: string | null;
  purpose: {
    type: '취업 준비' | '이직 준비' | '단순 개발 역량 향상' | '회사 내 프로젝트 원활하게 수행' | '기타';
    detail?: string;
  };
  profileImage: string | null;
};

const getTotalStudyTimeQuery = () => sql<number>`COALESCE(sum(${timers.totalTime}), 0)`;
const getStudyDaysQuery = () => sql<number>`COALESCE(count(distinct date_trunc('day', ${timers.startTime})), 0)`;
const getAverageStudyTimeQuery = () => sql<number>`
  CASE 
    WHEN COALESCE(${getStudyDaysQuery()}, 0) = 0 THEN 0 
    ELSE COALESCE(${getTotalStudyTimeQuery()}, 0) / NULLIF(${getStudyDaysQuery()}, 0)
  END
`;

export async function rankingRoutes(server: FastifyInstance) {
  server.get('/api/rankings', {
    schema: GetRankingsSchema,
    preValidation: async (request, reply) => {
      await server.authenticate(request, reply);
    },
    handler: async (request, reply) => {
      const { sortBy, page = 1, limit = 10 } = request.query as RankingQuery;
      const [{ total }] = await db
        .select({
          total: count()
        })
        .from(users)
        .innerJoin(profiles, eq(profiles.userId, users.id));

      const totalPages = Math.ceil(total / limit);
      const offset = (page - 1) * limit;

      const rankings = await db
        .select({
          userId: users.id,
          nickname: users.nickname,
          totalStudyTime: getTotalStudyTimeQuery(),
          studyDays: getStudyDaysQuery(),
          career: profiles.career,
          purpose: profiles.purpose,
          profileImage: profiles.profileImage
        })
        .from(users)
        .innerJoin(profiles, eq(profiles.userId, users.id))
        .leftJoin(timers, eq(timers.userId, users.id))
        .groupBy(users.id, users.nickname, profiles.career, profiles.purpose, profiles.profileImage)
        .orderBy(
          sortBy === SortBy.TOTAL
            ? desc(getTotalStudyTimeQuery())
            : desc(getAverageStudyTimeQuery())
        )
        .limit(limit)
        .offset(offset) as RankingResult[];

      const userIds = rankings.map(r => r.userId);

      const techStacksQuery = await db
        .select({
          userId: profiles.userId,
          techStackId: techStacks.id,
          techStackName: techStacks.name
        })
        .from(profileTechStacks)
        .innerJoin(profiles, eq(profiles.id, profileTechStacks.profileId))
        .innerJoin(techStacks, eq(techStacks.id, profileTechStacks.techStackId))
        .where(inArray(profiles.userId, userIds));

      const rankingItems = rankings.map((result, index) => {
        const userTechStacks = techStacksQuery
          .filter(ts => ts.userId === result.userId)
          .map(ts => ({
            id: ts.techStackId,
            name: ts.techStackName
          }));

        return {
          rank: offset + index + 1,
          userId: result.userId,
          nickname: result.nickname,
          totalStudyTime: Number(result.totalStudyTime) || 0,
          averageStudyTime: Number(result.studyDays ? (result.totalStudyTime || 0) / result.studyDays : 0) || 0,
          profile: {
            career: result.career || '',
            purpose: result.purpose,
            profileImage: result.profileImage,
            techStacks: userTechStacks
          }
        };
      });

      const response = {
        success: true,
        data: {
          rankings: rankingItems,
          pagination: {
            currentPage: page,
            totalPages,
            totalItems: total,
            hasNext: page < totalPages,
            hasPrev: page > 1
          }
        }
      };

      return response;
    }
  });
}

