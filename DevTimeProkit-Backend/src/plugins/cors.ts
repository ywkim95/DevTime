import { FastifyInstance } from 'fastify';
import cors from '@fastify/cors';

export async function corsPlugin(server: FastifyInstance) {
  await server.register(cors, {
    origin: true, // 모든 도메인 허용
    methods: ['GET', 'PUT', 'POST', 'DELETE', 'OPTIONS', 'PATCH'],
    credentials: true,
    exposedHeaders: ['set-cookie'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
    maxAge: 86400, // 24시간
  });
} 