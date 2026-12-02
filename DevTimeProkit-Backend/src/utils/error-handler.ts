import { FastifyError, FastifyReply, FastifyRequest } from 'fastify';
import { ValidationError, DuplicateError } from './custom-errors';
import { AUTH_MESSAGES } from '../constants/error-messages';

export const errorHandler = (
  error: FastifyError,
  request: FastifyRequest,
  reply: FastifyReply
) => {
  if (error.code === 'FST_JWT_NO_AUTHORIZATION_IN_HEADER' ||
    error.code === 'FST_JWT_AUTHORIZATION_TOKEN_EXPIRED' ||
    error.code === 'FST_JWT_AUTHORIZATION_TOKEN_INVALID') {
    return reply.status(401).send({
      success: false,
      error: {
        message: AUTH_MESSAGES.ERROR.UNAUTHORIZED,
        statusCode: 401
      }
    });
  }

  if (error.code === 'FAST_JWT_EXPIRED') {
    return reply.status(401).send({
      success: false,
      error: {
        message: AUTH_MESSAGES.ERROR.EXPIRED_TOKEN,
        statusCode: 401
      }
    });
  }

  if (error.code === 'FAST_JWT_MALFORMED' ||
    error.code === 'FAST_JWT_INVALID' ||
    error.code === 'FAST_JWT_INVALID_TOKEN' ||
    error.code === 'FAST_JWT_INVALID_SIGNATURE') {
    return reply.status(401).send({
      success: false,
      error: {
        message: AUTH_MESSAGES.ERROR.INVALID_TOKEN,
        statusCode: 401
      }
    });
  }

  if (error instanceof ValidationError) {
    return reply.status(error.statusCode).send({
      success: false,
      error: {
        message: error.message,
        statusCode: error.statusCode
      }
    });
  }

  if (error instanceof DuplicateError) {
    return reply.status(400).send({
      success: false,
      error: {
        message: error.message,
        statusCode: 400
      }
    });
  }

  request.log.error(error);
  const statusCode = error.statusCode || 500;
  const message = statusCode === 500 ? 'Internal Server Error' : error.message;

  return reply.status(statusCode).send({
    success: false,
    error: {
      message,
      statusCode
    }
  });
};
