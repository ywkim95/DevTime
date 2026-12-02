import { FastifyInstance } from 'fastify';
import jwt from '@fastify/jwt';
import { config } from '../config';

export async function jwtPlugin(server: FastifyInstance) {
  await server.register(jwt, {
    secret: config.jwt.secret as string,
    sign: {
      expiresIn: config.jwt.accessTokenExpiresIn
    }
  });
} 