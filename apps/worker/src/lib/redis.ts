import { Redis } from "ioredis";

const globalForRedis = globalThis as unknown as {
  redisConnection: Redis | undefined;
};

function createConnection() {
  const url = process.env.REDIS_URL;
  if (!url) {
    throw new Error("REDIS_URL não configurada");
  }
  // BullMQ exige maxRetriesPerRequest: null para usar comandos bloqueantes.
  return new Redis(url, { maxRetriesPerRequest: null });
}

export const redisConnection = globalForRedis.redisConnection ?? createConnection();

if (process.env.NODE_ENV !== "production") {
  globalForRedis.redisConnection = redisConnection;
}
