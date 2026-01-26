import { tournamentService } from './tournament.service.js';

export async function tournamentController(fastify) {

  // Get All Tournaments (Replaces Health Check)
  fastify.get('/', {
    schema: {
      tags: ['Tournament'],
      description: 'Get a list of all available tournaments',
      response: {
        200: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              id: { type: 'integer' },
              name: { type: 'string' },
            }
          }
        }
      }
    }
  }, async () => {
    return tournamentService.getTournaments();
  });

  // Create Tournament
  fastify.post('/', {
    schema: {
      tags: ['Tournament'],
      description: 'Create a new tournament. The creator becomes the first admin.',
      body: {
        type: 'object',
        required: ['name'],
        properties: {
          name: { type: 'string', minLength: 3, maxLength: 32 },
          blinds: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                n1: { type: 'integer' },
                n2: { type: 'integer' },
                timestamp: { type: 'string', format: 'date-time' } // or number depending on your entity
              }
            }
          }
        }
      },
      response: {
        201: {
          type: 'object',
          properties: {
            id: { type: 'integer' },
            name: { type: 'string' }
          }
        }
      }
    }
  }, async (req, reply) => {
    // Gateway injects x-user-id
    const userId = parseInt(req.headers['x-user-id']);
    const { name, blinds } = req.body;

    const result = await tournamentService.createTournament(name, userId, blinds);
    return reply.code(201).send(result);
  });

  // Get My Tournaments
  fastify.get('/me', {
    schema: {
      tags: ['Tournament'],
      description: 'Get tournaments associated with the current user. Use query param "role" to filter by admin/player context.',
      querystring: {
        type: 'object',
        properties: {
          role: { type: 'string', enum: ['admin', 'player'], default: 'player' }
        }
      }
    }
  }, async (req) => {
    const userId = parseInt(req.headers['x-user-id']);
    const isAdminView = req.query.role === 'admin';

    return tournamentService.getMyTournaments(userId, isAdminView);
  });

  // Get Tournament Details
  fastify.get('/:id', {
    schema: {
      tags: ['Tournament'],
      description: 'Get details of a specific tournament including tables and players.',
      params: {
        type: 'object',
        properties: {
          id: { type: 'integer' }
        }
      }
    }
  }, async (req) => {
    return tournamentService.getTournamentDetails(req.params.id);
  });

  // Join Tournament
  fastify.post('/:id/join', {
    schema: {
      tags: ['Tournament'],
      description: 'Join a tournament as a player or register as an admin.',
      params: {
        type: 'object',
        properties: {
          id: { type: 'integer' }
        }
      },
      body: {
        type: 'object',
        properties: {
          isAdmin: { type: 'boolean', default: false, description: 'Set to true to join as an admin' }
        }
      },
      response: {
        200: {
          type: 'object',
          properties: {
            message: { type: 'string' },
            tableId: { type: 'integer', nullable: true },
            tournamentId: { type: 'integer' }
          }
        }
      }
    }
  }, async (req) => {
    const tournamentId = req.params.id;
    const userId = parseInt(req.headers['x-user-id']);
    const { isAdmin } = req.body;

    return tournamentService.joinTournament(tournamentId, userId, isAdmin);
  });

  // Eliminate Player
  fastify.post('/:id/eliminate', {
    schema: {
      tags: ['Tournament'],
      description: 'Eliminate a player from the tournament. Requires Admin privileges.',
      params: {
        type: 'object',
        properties: {
          id: { type: 'integer' }
        }
      },
      body: {
        type: 'object',
        required: ['userId'],
        properties: {
          userId: { type: 'integer', description: 'The ID of the user to eliminate' }
        }
      }
    }
  }, async (req) => {
    const tournamentId = req.params.id;
    const targetUserId = req.body.userId;

    const userRole = req.headers['x-user-role'];
    const isAdmin = userRole === 'admin';
    return tournamentService.eliminatePlayer(tournamentId, targetUserId, isAdmin);
  });
}
