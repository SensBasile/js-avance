import Fastify from 'fastify';
import swagger from '@fastify/swagger';
import swaggerUi from '@fastify/swagger-ui';
import { db } from '@wtd/common-mysql';
import { valkey } from '@wtd/common-valkey';
import { logger } from '@wtd/common-utils';

const fastify = Fastify({
  logger: false,
  ajv: {
    customOptions: {
      keywords: ['example']
    }
  }
});
const PORT = 3001;

await fastify.register(swagger, {
  swagger: {
    info: {
      title: 'Tournament Service',
      description: 'API for creating and managing tournaments',
      version: '1.0.0',
    },
    tags: [
      { name: 'Tournaments', description: 'Tournament management endpoints' }
    ],
  }
});

await fastify.register(swaggerUi, {
  routePrefix: '/documentation',
});

fastify.get('/', {
  schema: {
    description: 'Service Health Check',
    tags: ['System'],
    response: {
      200: {
        type: 'object',
        properties: {
          service: { type: 'string' },
          status: { type: 'string' }
        }
      }
    }
  }
}, async () => {
  return { service: 'Tournament Service', status: 'online' };
});

// Create Tournament
fastify.post('/tournaments', {
  schema: {
    description: 'Create a new tournament',
    tags: ['Tournaments'],
    body: {
      type: 'object',
      required: ['name', 'structure'],
      properties: {
        name: { type: 'string', example: 'Winter Cup 2024' },
        structure: { type: 'string', example: 'single-elimination' } // Adjust type if object
      }
    },
    response: {
      201: {
        description: 'Tournament created successfully',
        type: 'object',
        properties: {
          id: { type: 'number' },
          name: { type: 'string' },
          status: { type: 'string' }
        }
      },
      500: {
        type: 'object',
        properties: {
          error: { type: 'string' }
        }
      }
    }
  }
}, async (req, reply) => {
  const { name, structure } = req.body;

  try {

    const id = result.insertId || result[0]?.insertId;

    await valkey.set(`tournament:${id}:status`, 'REGISTERING');

    logger('TOURNAMENT', `Nouveau tournoi créé: ${name} (ID: ${id})`);

    return reply.code(201).send({ id, name, status: 'REGISTERING' });

  } catch (error) {
    fastify.log.error(error);
    return reply.code(500).send({ error: 'Erreur création tournoi' });
  }
});

const start = async () => {
  try {
    await db.initialize();
    logger('DB', 'TypeORM DataSource has been initialized!');

    await fastify.listen({ port: PORT, host: '0.0.0.0' });
    logger('TOURNAMENT', `Service running on http://localhost:${PORT}`);
    logger('TOURNAMENT', `Docs available at http://localhost:${PORT}/documentation`);
  } catch (err) {
    logger('TOURNAMENT', `Startup Error: ${err.message}`);
    process.exit(1);
  }
};

void start();
