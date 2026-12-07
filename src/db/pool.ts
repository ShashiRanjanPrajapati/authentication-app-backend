import "dotenv/config";
import { Pool, type PoolConfig } from "pg";

function getDefaultConnectionString(): string {
  if (process.env.DATABASE_URL) {
    return process.env.DATABASE_URL;
  }
  if (process.env.POSTGRES_URL) {
    return process.env.POSTGRES_URL;
  }

  const { PGUSER, PGPASSWORD, PGHOST, PGDATABASE } = process.env;
  if (PGUSER && PGPASSWORD && PGHOST && PGDATABASE) {
    return `postgresql://${encodeURIComponent(PGUSER)}:${encodeURIComponent(PGPASSWORD)}@${PGHOST}/${PGDATABASE}?sslmode=require`;
  }

  throw new Error(
    "Database connection environment variables (DATABASE_URL or PG* variables) are not set",
  );
}

function isLocalConnection(connectionString: string): boolean {
  return (
    connectionString.includes("localhost") ||
    connectionString.includes("127.0.0.1")
  );
}

export function createPool(connectionString = getDefaultConnectionString()): Pool {
  const config: PoolConfig = {
    connectionString,
  };

  if (!isLocalConnection(connectionString)) {
    config.ssl = { rejectUnauthorized: false };
  }

  return new Pool(config);
}

const pool = createPool();

export default pool;
