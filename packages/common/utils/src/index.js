import Fastify from 'fastify';
import swagger from '@fastify/swagger';
import swaggerUi from '@fastify/swagger-ui';

export const logger = (service, msg) => {
    console.log(`[${new Date().toISOString()}] [${service}] ${msg}`);
};

export class HttpError extends Error {
  constructor(statusCode, message) {
    super(message);
    this.statusCode = statusCode;
    this.name = 'HttpError';
  }
}

export class NotFoundError extends HttpError {
  constructor(message = 'Resource not found') {
    super(404, message);
  }
}

export class BadRequestError extends HttpError {
  constructor(message = 'Bad Request') {
    super(400, message);
  }
}

export const fastifyWithErrorHandling = async (title, description) => {
  const fastify = Fastify({
    logger: false,
    ajv: {
      customOptions: {
        keywords: ['example']
      }
    }
  });
  fastify.setErrorHandler(function (error, request, reply) {
    if (error instanceof HttpError) {
      fastify.log.info(`API Error: ${error.message}`); // Optional logging

      reply.status(error.statusCode).send({
        message: error.message,
      });
    } else {
      fastify.log.error(error);

      reply.status(500).send({
        message: 'Internal Server Error'
      });
    }
  });
  await fastify.register(swagger, {
    swagger: {
      info: {
        title: title,
        description: description,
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
    }
  });

  await fastify.register(swaggerUi, {
    routePrefix: '/documentation',
  });

  return fastify;
}
