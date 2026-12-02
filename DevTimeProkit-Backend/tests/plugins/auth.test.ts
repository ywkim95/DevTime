import { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { authPlugin } from '../../src/plugins/auth';
import { AUTH_MESSAGES } from '../../src/constants/error-messages';

describe('Auth Plugin Unit Tests', () => {
  let mockServer: Partial<FastifyInstance>;
  let mockRequest: Partial<FastifyRequest>;
  let mockReply: Partial<FastifyReply>;

  beforeEach(() => {
    mockRequest = {
      jwtVerify: jest.fn()
    };

    mockReply = {
      status: jest.fn().mockReturnThis(),
      send: jest.fn()
    };

    mockServer = {
      decorate: jest.fn(),
      register: jest.fn()
    };
  });

  it('authenticate 데코레이터를 서버에 추가해야 함', async () => {
    await authPlugin(mockServer as FastifyInstance);

    expect(mockServer.decorate).toHaveBeenCalledWith(
      'authenticate',
      expect.any(Function)
    );
  });

  describe('authenticate 데코레이터', () => {
    let authenticate: (request: FastifyRequest, reply: FastifyReply) => Promise<void>;

    beforeEach(async () => {
      await authPlugin(mockServer as FastifyInstance);
      authenticate = (mockServer.decorate as jest.Mock).mock.calls[0][1];
    });

    it('유효한 토큰이면 다음 핸들러로 진행해야 함', async () => {
      (mockRequest.jwtVerify as jest.Mock).mockResolvedValue(true);

      await authenticate(
        mockRequest as FastifyRequest,
        mockReply as FastifyReply
      );

      expect(mockRequest.jwtVerify).toHaveBeenCalled();
      expect(mockReply.status).not.toHaveBeenCalled();
      expect(mockReply.send).not.toHaveBeenCalled();
    });

    it('유효하지 않은 토큰이면 401 에러를 반환해야 함', async () => {
      (mockRequest.jwtVerify as jest.Mock).mockRejectedValue(new Error('Invalid token'));

      await authenticate(
        mockRequest as FastifyRequest,
        mockReply as FastifyReply
      );

      expect(mockReply.status).toHaveBeenCalledWith(401);
      expect(mockReply.send).toHaveBeenCalledWith({
        success: false,
        error: {
          message: AUTH_MESSAGES.ERROR.UNAUTHORIZED,
          statusCode: 401
        }
      });
    });
  });
}); 