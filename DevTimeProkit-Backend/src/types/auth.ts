export interface JWTPayload {
  id: string;
  email: string;
  nickname: string;
  iat: number;
  exp: number;
} 