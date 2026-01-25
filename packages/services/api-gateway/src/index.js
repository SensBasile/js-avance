import Fastify from 'fastify';
import proxy from '@fastify/http-proxy';
import jwt from 'jsonwebtoken';
import swagger from '@fastify/swagger';
import swaggerUi from '@fastify/swagger-ui';
import { logger } from '@wtd/common-utils';

const fastify = Fastify({ logger: false });
const PORT = 3000;
const JWT_SECRET = process.env.JWT_SECRET || 'dev-secret';

const authenticate = async (req, reply) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader) {
      throw new Error('No token provided');
    }
    const token = authHeader.split(' ')[1];
    const decoded = jwt.verify(token, JWT_SECRET);
    req.headers['x-user-id'] = decoded.id;
    req.headers['x-user-role'] = decoded.role;
    req.headers['x-user-alias'] = decoded.alias;
  } catch (err) {
    logger('GATEWAY', `Auth failed: ${err.message}`);
    return reply.code(401).send({ error: 'Unauthorized', message: err.message });
  }
};

await fastify.register(swagger, {
  swagger: {
    info: {
      title: 'WTD API Gateway',
      description: 'Entry point for Auth, Tournaments, and Chrono services',
      version: '1.0.0',
    },
    securityDefinitions: {
      apiKey: {
        type: 'apiKey',
        name: 'Authorization',
        in: 'header',
        description: 'Bearer <token>'
      }
    }
  },
  transform: ({ schema, url, route, swaggerObject }) => {
    if (url.startsWith('/auth') || url.startsWith('/api')) {
      return { schema: { ...schema, hide: true }, url, route, swaggerObject };
    }
    return { schema, url, route, swaggerObject };
  }
});

await fastify.register(swaggerUi, {
  routePrefix: '/documentation',
  uiConfig: {
    docExpansion: 'list',
    deepLinking: false
  },
  staticCSP: true,
});

// Requests to http://gateway:3000/auth/login -> http://auth-service:3002/login
fastify.register(proxy, {
  upstream: 'http://localhost:3002',
  prefix: '/auth',
  rewritePrefix: '',
  http2: false,
});

fastify.register(proxy, {
  upstream: 'http://localhost:3001',
  prefix: '/api',
  rewritePrefix: '',
  preHandler: authenticate,
});

fastify.get('/', {
  schema: {
    description: 'Health check endpoint',
    response: {
      200: { type: 'string' }
    }
  }
}, async () => 'API Gateway Ready');

const start = async () => {
  try {
    await fastify.listen({ port: PORT, host: '0.0.0.0' });
    logger('GATEWAY', `Running on http://localhost:${PORT}`);
    logger('GATEWAY', `Swagger available at http://localhost:${PORT}/documentation`);
  } catch (err) {
    console.error(err);
    process.exit(1);
  }
};

void start();
