import { hashPassword, comparePassword } from '../../src/utils/password';

describe('Password Utils Unit Tests', () => {
  const plainPassword = 'Test12!@';

  describe('hashPassword', () => {
    it('비밀번호를 해시화해야 함', async () => {
      const hashedPassword = await hashPassword(plainPassword);

      expect(hashedPassword).toBeDefined();
      expect(hashedPassword).not.toBe(plainPassword);
      expect(hashedPassword.length).toBeGreaterThan(0);
    });

    it('같은 비밀번호도 다른 해시값을 생성해야 함', async () => {
      const hash1 = await hashPassword(plainPassword);
      const hash2 = await hashPassword(plainPassword);

      expect(hash1).not.toBe(hash2);
    });

    it('빈 문자열이나 null 입력 시 에러를 발생시켜야 함', async () => {
      await expect(hashPassword('')).rejects.toThrow();
      await expect(hashPassword(null as any)).rejects.toThrow();
    });
  });

  describe('comparePassword', () => {
    it('올바른 비밀번호는 true를 반환해야 함', async () => {
      const hashedPassword = await hashPassword(plainPassword);
      const isValid = await comparePassword(plainPassword, hashedPassword);

      expect(isValid).toBe(true);
    });

    it('잘못된 비밀번호는 false를 반환해야 함', async () => {
      const hashedPassword = await hashPassword(plainPassword);
      const isValid = await comparePassword('WrongPass12!@', hashedPassword);

      expect(isValid).toBe(false);
    });

    it('빈 문자열이나 null 입력 시 false를 반환해야 함', async () => {
      const hashedPassword = await hashPassword(plainPassword);

      await expect(comparePassword('', hashedPassword)).resolves.toBe(false);
      await expect(comparePassword(null as any, hashedPassword)).resolves.toBe(false);
    });
  });
}); 