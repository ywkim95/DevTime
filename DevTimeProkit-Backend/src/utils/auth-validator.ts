export function validatePassword(password: string): boolean {
  // 최소 8자 이상
  if (password.length < 8) return false;

  // 영문 포함
  if (!/[a-zA-Z]/.test(password)) return false;

  // 숫자 포함
  if (!/[0-9]/.test(password)) return false;

  return true;
}

export function validateEmail(email: string): boolean {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email);
}