import { FastifyInstance } from 'fastify';
import { db } from '../../config/database';
import { techStacks } from '../../db/schema/tech-stacks';
import { ValidationError } from '../../utils/custom-errors';
import { ilike } from 'drizzle-orm';
import { GetTechStacksSchema, CreateTechStackSchema } from './tech-stack.schema';

export async function techStackRoutes(server: FastifyInstance) {
  // 기술 스택 검색
  server.get('/api/tech-stacks', {
    schema: GetTechStacksSchema,
    preValidation: async (request, reply) => {
      await server.authenticate(request, reply);
    }
  }, async (request) => {
    const { keyword } = request.query as { keyword?: string };  // optional로 변경

    const query = db
      .select()
      .from(techStacks);

    if (keyword) {
      query.where(ilike(techStacks.name, `%${keyword}%`));
    }

    const results = await query.limit(10);
    return { results };
  });

  // 기술 스택 추가
  server.post('/api/tech-stacks', {
    schema: CreateTechStackSchema,
    preValidation: async (request, reply) => {
      await server.authenticate(request, reply);
    }
  }, async (request, reply) => {
    const { name } = request.body as { name: string };

    // 중복 체크
    const existing = await db
      .select()
      .from(techStacks)
      .where(ilike(techStacks.name, name))
      .limit(1);

    if (existing.length > 0) {
      throw new ValidationError('해당 기술 스택은 이미 존재합니다.', 400);
    }

    const [techStack] = await db
      .insert(techStacks)
      .values({ name })
      .returning();

    return reply.status(201).send({
      message: '기술 스택이 성공적으로 추가되었습니다.',
      techStack
    });
  });
} 