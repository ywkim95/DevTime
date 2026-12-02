import { FastifyError } from 'fastify';
import { errorHandler } from '../../src/utils/error-handler';
import { ValidationError, DuplicateError } from '../../src/utils/custom-errors';
import { AUTH_MESSAGES } from '../../src/constants/error-messages';

describe('Error Handler Unit Tests', () => {
  let mockRequest: any;
  let mockReply: any;

  beforeEach(() => {
    mockRequest = {
      log: { error: jest.fn() }
    };
    mockReply = {
      status: jest.fn().mockReturnThis(),
      send: jest.fn()
    };
  });

  it('ValidationError를 올바르게 처리해야 함', () => {
    const error = Object.assign(new ValidationError('테스트 에러', 400), {
      code: 'VALIDATION_ERROR'
    }) as FastifyError;

    errorHandler(error, mockRequest, mockReply);

    expect(mockReply.status).toHaveBeenCalledWith(400);
    expect(mockReply.send).toHaveBeenCalledWith({
      success: false,
      error: {
        message: '테스트 에러',
        statusCode: 400
      }
    });
  });

  it('DuplicateError를 올바르게 처리해야 함', () => {
    const error = Object.assign(new DuplicateError('중복 에러', 400), {
      code: 'DUPLICATE_ERROR'
    }) as FastifyError;

    errorHandler(error, mockRequest, mockReply);

    expect(mockReply.status).toHaveBeenCalledWith(400);
    expect(mockReply.send).toHaveBeenCalledWith({
      success: false,
      error: {
        message: '중복 에러',
        statusCode: 400
      }
    });
  });

  it('JWT 인증 에러를 올바르게 처리해야 함', () => {
    const error = Object.assign(new Error('JWT 에러'), {
      code: 'FST_JWT_NO_AUTHORIZATION_IN_HEADER'
    }) as FastifyError;

    errorHandler(error, mockRequest, mockReply);

    expect(mockReply.status).toHaveBeenCalledWith(401);
    expect(mockReply.send).toHaveBeenCalledWith({
      success: false,
      error: {
        message: AUTH_MESSAGES.ERROR.UNAUTHORIZED,
        statusCode: 401
      }
    });
  });

  it('알 수 없는 에러는 500 에러로 처리해야 함', () => {
    const error = Object.assign(new Error('알 수 없는 에러'), {
      code: 'UNKNOWN_ERROR'
    }) as FastifyError;

    errorHandler(error, mockRequest, mockReply);

    expect(mockReply.status).toHaveBeenCalledWith(500);
    expect(mockReply.send).toHaveBeenCalledWith({
      success: false,
      error: {
        message: 'Internal Server Error',
        statusCode: 500
      }
    });
  });
}); 