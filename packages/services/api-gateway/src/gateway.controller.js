import proxy from '@fastify/http-proxy';
import { gatewayService } from './gateway.service.js';

export async function gatewayController(fastify) {
  const authenticate = async (req, reply) => {
    const decoded = gatewayService.verifyToken(req.headers.authorization);

    req.headers['x-user-id'] = decoded.id;
    req.headers['x-user-role'] = decoded.role;
    req.headers['x-user-alias'] = decoded.alias;
  };

  fastify.get('/', {
    schema: {
      description: 'Health check endpoint',
      tags: ['System'],
      response: {
        200: { type: 'string' }
      }
    }
  }, async () => {
    return gatewayService.getHealth();
  });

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
}
