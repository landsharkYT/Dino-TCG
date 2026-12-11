export function databasePoolConfig(env: Record<string, string | undefined>) {
  const integer = (name: string, fallback: number, limit: number) => {
    const raw = env[name];
    if (raw === undefined) return fallback;
    if (!/^[1-9]\d*$/.test(raw) || !Number.isSafeInteger(Number(raw)) || Number(raw) > limit) {
      throw new Error(`${name} must be an integer between 1 and ${limit}.`);
    }
    return Number(raw);
  };
  return {
    max: integer("DATABASE_POOL_MAX", 2, 100),
    connectionTimeoutMillis: integer("DATABASE_POOL_ACQUIRE_TIMEOUT_MS", 5000, 60000),
    idleTimeoutMillis: integer("DATABASE_POOL_IDLE_TIMEOUT_MS", 10000, 300000),
  };
}
