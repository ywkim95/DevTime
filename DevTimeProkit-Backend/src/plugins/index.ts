import { FastifyInstance } from 'fastify';
import { swaggerPlugin } from './swagger';
import { jwtPlugin } from './jwt';
import { corsPlugin } from './cors';
import { authPlugin } from './auth';
import { rateLimitPlugin } from './rate-limit';

export async function registerPlugins(server: FastifyInstance) {
  await corsPlugin(server);
  await rateLimitPlugin(server);
  await jwtPlugin(server);
  await swaggerPlugin(server);
  await authPlugin(server);
}
