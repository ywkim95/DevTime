import { validateEmail, validatePassword } from '../../src/utils/auth-validator';

describe('Auth Validator Unit Tests', () => {
  describe('validateEmail', () => {
    const validEmails = [
      'test@example.com',
      'user.name@domain.co.kr',
      'user+label@domain.com'
    ];

    const invalidEmails = [
      'invalid-email',
      'test@',
      '@example.com',
      'test@.com',
      'test@com.',
      ''
    ];

    test.each(validEmails)('올바른 이메일 형식을 허용해야 함: %s', (email) => {
      expect(validateEmail(email)).toBe(true);
    });

    test.each(invalidEmails)('잘못된 이메일 형식을 거부해야 함: %s', (email) => {
      expect(validateEmail(email)).toBe(false);
    });
  });

  describe('validatePassword', () => {
    const validPasswords = [
      'password123',
      'abcd1234',
      'test9876',
      'myPass123'
    ];

    const invalidPasswords = [
      // 8자 미만
      'pass123',
      // 영문 없음
      '12345678',
      // 숫자 없음
      'password',
      // 빈 문자열
      ''
    ];

    test.each(validPasswords)('올바른 비밀번호 형식을 허용해야 함: %s', (password) => {
      expect(validatePassword(password)).toBe(true);
    });

    test.each(invalidPasswords)('잘못된 비밀번호 형식을 거부해야 함: %s', (password) => {
      expect(validatePassword(password)).toBe(false);
    });
  });
}); 