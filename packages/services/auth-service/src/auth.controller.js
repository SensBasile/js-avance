import { authService } from './auth.service.js';

export async function authController(fastify) {

  // Health Check
  fastify.get('/', {
    schema: {
      tags: ['System'],
      description: 'Service Health Check'
    }
  }, async () => {
    return authService.getHealth();
  });

  // Register Route
  fastify.post('/register', {
    schema: {
      tags: ['Auth'],
      description: 'Register a new user',
      body: {
        type: 'object',
        required: ['alias', 'password'],
        properties: {
          alias: { type: 'string', minLength: 3 },
          password: { type: 'string', minLength: 6 },
          admin: { type: 'boolean'}
        }
      },
      response: {
        201: {
          type: 'object',
          properties: { message: { type: 'string' } }
        },
        409: {
          type: 'object',
          properties: {
            error: { type: 'boolean' },
            message: { type: 'string' }
          }
        }
      }
    }
  }, async (req, reply) => {
    const { alias, password, admin } = req.body;
    const result = await authService.register(alias, password, admin);
    return reply.code(201).send(result);
  });

  // Login Route
  fastify.post('/login', {
    schema: {
      tags: ['Auth'],
      description: 'Login and retrieve JWT',
      body: {
        type: 'object',
        required: ['alias', 'password'],
        properties: {
          alias: { type: 'string' },
          password: { type: 'string' }
        }
      },
      response: {
        200: {
          type: 'object',
          properties: { token: { type: 'string' } }
        },
        401: {
          type: 'object',
          properties: {
            error: { type: 'boolean' },
            message: { type: 'string' }
          }
        }
      }
    }
  }, async (req) => {
    const { alias, password } = req.body;
    return authService.login(alias, password);
  });
}
