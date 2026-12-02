import Fastify from 'fastify';
import { config } from './config';
import { registerPlugins } from './plugins';
import { registerRoutes } from './routes';
import { errorHandler } from './utils/error-handler';
import { initDb } from './config/database';

export async function buildServer() {
  await initDb();

  const server = Fastify({
    logger: process.env.NODE_ENV !== 'test'
  });

  await registerPlugins(server);
  await registerRoutes(server);
  server.setErrorHandler(errorHandler);

  return server;
}

const server = buildServer();

if (require.main === module) {
  server.then(app => {
    app.listen({ port: Number(config.port), host: '0.0.0.0' })
      .then(() => {
        console.log(`서버가 포트 ${config.port}에서 실행 중입니다.`);
      })
      .catch(error => {
        console.error('서버 시작 실패:', error);
        process.exit(1);
      });
  });
}

export default server;
