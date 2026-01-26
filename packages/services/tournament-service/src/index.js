import { db } from '@wtd/common-mysql';
import { fastifyWithErrorHandling, logger } from '@wtd/common-utils';
import { tournamentController } from './tournament.controller.js';

const PORT = 3001;

const start = async () => {
  try {
    await db.initialize();
    logger('DB', 'TypeORM DataSource has been initialized!');

    const fastify = await fastifyWithErrorHandling(
      'Tournament Service',
      'API for creating and managing tournaments'
    );

    await fastify.register(tournamentController);

    await fastify.listen({ port: PORT, host: '0.0.0.0' });
    logger('TOURNAMENT', `Service running on http://localhost:${PORT}`);
    logger('TOURNAMENT', `Docs available at http://localhost:${PORT}/documentation`);

  } catch (err) {
    logger('TOURNAMENT', `Startup Error: ${err.message}`);
    process.exit(1);
  }
};

void start();
