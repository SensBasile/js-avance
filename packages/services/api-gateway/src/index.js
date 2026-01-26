import { fastifyWithErrorHandling, logger } from '@wtd/common-utils';
import { gatewayController } from './gateway.controller.js';

const PORT = 3000;

const start = async () => {
  try {
    const fastify = await fastifyWithErrorHandling(
      'WTD API Gateway',
      'Entry point for Auth, Tournaments, and Chrono services'
    );

    await fastify.register(gatewayController);

    await fastify.listen({ port: PORT, host: '0.0.0.0' });
    logger('GATEWAY', `Running on http://localhost:${PORT}`);
    logger('GATEWAY', `Swagger available at http://localhost:${PORT}/documentation`);

  } catch (err) {
    logger('GATEWAY', `Startup Error: ${err.message}`);
    process.exit(1);
  }
};

void start();
