import { eq } from "drizzle-orm";
import { FastifyInstance } from "fastify";
import { config } from "../config";
import { db } from "../config/database";
import { users } from "../db/schema/users";

export async function generateTokens(server: FastifyInstance, userId: string) {
  const [user] = await db
    .select()
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);

  const accessToken = await server.jwt.sign(
    {
      id: user.id,
      email: user.email,
      nickname: user.nickname
    },
    { expiresIn: config.jwt.accessTokenExpiresIn }
  );

  const refreshToken = await server.jwt.sign(
    {
      id: user.id,
      deviceId: Date.now().toString(),
    },
    { expiresIn: config.jwt.refreshTokenExpiresIn }
  );

  return { accessToken, refreshToken };
}