import { db } from "@wtd/common-mysql";
import { fastifyWithErrorHandling, logger } from '@wtd/common-utils'; // Importing your custom utility
import { authController } from './auth.controller.js';

const PORT = 3002;

const startServer = async () => {
  try {
    await db.initialize();
    logger('DB', 'Database connected successfully');

    const fastify = await fastifyWithErrorHandling(
      'Auth Service API',
      'API for user registration and authentication'
    );

    await fastify.register(authController);

    await fastify.listen({ port: PORT, host: '0.0.0.0' });
    logger('AUTH', `Running on http://localhost:${PORT}`);
    logger('AUTH', `Docs at http://localhost:${PORT}/documentation`);

  } catch (err) {
    logger('AUTH', `Startup Error: ${err.message}`);
    process.exit(1);
  }
};

void startServer();
