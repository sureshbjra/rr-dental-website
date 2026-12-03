import "server-only";
import mysql from "mysql2/promise";

// One shared pool per server process (survives Next.js dev hot-reloads).
const globalForDb = globalThis as unknown as { tidbPool?: mysql.Pool };

export const db =
  globalForDb.tidbPool ??
  mysql.createPool({
    host: process.env.TIDB_HOST,
    port: Number(process.env.TIDB_PORT ?? 4000),
    user: process.env.TIDB_USER,
    password: process.env.TIDB_PASSWORD,
    database: process.env.TIDB_DATABASE,
    // All DATETIME columns are written with UTC_TIMESTAMP(), so read them back as UTC too.
    timezone: "Z",
    // TiDB Cloud requires TLS. TIDB_SSL=false is only for a local MySQL used in development.
    ssl: process.env.TIDB_SSL === "false" ? undefined : { minVersion: "TLSv1.2", rejectUnauthorized: true },
    connectionLimit: 5,
    waitForConnections: true,
  });

if (process.env.NODE_ENV !== "production") globalForDb.tidbPool = db;

/** MySQL duplicate-key error (e.g. email already registered). */
export function isDuplicateKey(error: unknown): error is { code: string; sqlMessage?: string } {
  return typeof error === "object" && error !== null && (error as { code?: string }).code === "ER_DUP_ENTRY";
}
