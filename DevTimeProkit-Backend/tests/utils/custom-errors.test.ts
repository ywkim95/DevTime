import { ValidationError, DuplicateError } from '../../src/utils/custom-errors';

describe('Custom Errors Unit Tests', () => {
  describe('ValidationError', () => {
    it('기본 상태코드는 400이어야 함', () => {
      const error = new ValidationError('유효성 검사 실패');

      expect(error.message).toBe('유효성 검사 실패');
      expect(error.statusCode).toBe(400);
      expect(error.name).toBe('ValidationError');
    });

    it('커스텀 상태코드를 설정할 수 있어야 함', () => {
      const error = new ValidationError('토큰 만료', 401);

      expect(error.message).toBe('토큰 만료');
      expect(error.statusCode).toBe(401);
    });
  });

  describe('DuplicateError', () => {
    it('기본 상태코드는 400이어야 함', () => {
      const error = new DuplicateError('중복된 이메일');

      expect(error.message).toBe('중복된 이메일');
      expect(error.statusCode).toBe(400);
      expect(error.name).toBe('DuplicateError');
    });

    it('커스텀 상태코드를 설정할 수 있어야 함', () => {
      const error = new DuplicateError('중복된 닉네임', 409);

      expect(error.message).toBe('중복된 닉네임');
      expect(error.statusCode).toBe(409);
    });
  });
}); 