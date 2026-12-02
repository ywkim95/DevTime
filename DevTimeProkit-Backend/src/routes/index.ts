import { FastifyInstance } from 'fastify';
import { healthRoutes } from './health';
import { authRoutes } from './auth/auth';
import { techStackRoutes } from './tech-stack/tech-stack';
import { uploadRoutes } from './upload/upload';
import { errorHandler } from '../utils/error-handler';
import { profileRoutes } from './profile/profile';
import { timerRoutes } from './timer/timer';
import { taskRoutes } from './task/task';
import { statsRoutes } from './stats/stats';
import { heatmapRoutes } from './heatmap/heatmap';
import { rankingRoutes } from './ranking/ranking';
import { studyLogRoutes } from './study-log/study-log';

export async function registerRoutes(server: FastifyInstance) {
  server.setErrorHandler(errorHandler);

  await healthRoutes(server);
  await authRoutes(server);
  await techStackRoutes(server);
  await uploadRoutes(server);
  await profileRoutes(server);
  await timerRoutes(server);
  await taskRoutes(server);
  await statsRoutes(server);
  await heatmapRoutes(server);
  await rankingRoutes(server);
  await studyLogRoutes(server);
}

