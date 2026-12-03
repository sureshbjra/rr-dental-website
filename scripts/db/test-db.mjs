// Run: node scripts/db/test-db.mjs
// Connects to TiDB Cloud, creates the database and all portal tables, and prints what it finds.
import { readFileSync } from "node:fs";
import { connect, loadEnv } from "./env.mjs";

loadEnv();
const dbName = process.env.TIDB_DATABASE;

const conn = await connect({ database: false });
const [[ver]] = await conn.query("SELECT VERSION() AS version, UTC_TIMESTAMP() AS now");
console.log("✅ Connected to TiDB:", ver.version, "| UTC time:", ver.now.toISOString());

await conn.query(`CREATE DATABASE IF NOT EXISTS \`${dbName}\``);
await conn.query(`USE \`${dbName}\``);

const schema = readFileSync(new URL("./schema.sql", import.meta.url), "utf8")
  .replace(/^\s*--.*$/gm, "")
  .split(";")
  .map((s) => s.trim())
  .filter(Boolean);
for (const statement of schema) await conn.query(statement);

const [tables] = await conn.query("SHOW TABLES");
console.log(`✅ Database "${dbName}" ready. Tables:`, tables.map((t) => Object.values(t)[0]).join(", "));

const [[counts]] = await conn.query(
  "SELECT COUNT(*) AS users, SUM(role = 'admin') AS admins FROM users"
);
console.log(`   Users: ${counts.users} (admins: ${counts.admins ?? 0})`);
if (!Number(counts.admins)) console.log("   ➜ No admin yet — run: node scripts/db/create-admin.mjs");

await conn.end();
