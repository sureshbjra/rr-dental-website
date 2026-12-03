// Shared helpers for the scripts in scripts/db (plain Node, no extra dependencies).
import { readFileSync } from "node:fs";
import mysql from "mysql2/promise";

/** Loads .env.local into process.env (without overriding variables already set). */
export function loadEnv() {
  const file = new URL("../../.env.local", import.meta.url);
  for (const line of readFileSync(file, "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^(['"])(.*)\1$/, "$2");
  }
}

/** Opens a TLS connection to TiDB Cloud. Pass { database: false } to connect without selecting a database. */
export function connect({ database = true } = {}) {
  const { TIDB_HOST, TIDB_PORT, TIDB_USER, TIDB_PASSWORD, TIDB_DATABASE } = process.env;
  return mysql.createConnection({
    host: TIDB_HOST,
    port: Number(TIDB_PORT || 4000),
    user: TIDB_USER,
    password: TIDB_PASSWORD,
    database: database ? TIDB_DATABASE : undefined,
    timezone: "Z",
    // TiDB Cloud requires TLS. TIDB_SSL=false is only for a local MySQL used in development.
    ssl: process.env.TIDB_SSL === "false" ? undefined : { minVersion: "TLSv1.2", rejectUnauthorized: true },
  });
}
