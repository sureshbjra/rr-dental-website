// Run: node scripts/db/create-admin.mjs
// Creates an admin account (or promotes an existing account to admin and sets a new password).
// The password is typed hidden and stored only as an scrypt hash — the same format the app uses.
import { randomBytes, scrypt as scryptCb } from "node:crypto";
import { promisify } from "node:util";
import readline from "node:readline";
import { connect, loadEnv } from "./env.mjs";

const scrypt = promisify(scryptCb);
const N = 16384, R = 8, P = 1, KEYLEN = 64;

async function hashPassword(password) {
  const salt = randomBytes(16);
  const key = await scrypt(password.normalize("NFKC"), salt, KEYLEN, { N, r: R, p: P, maxmem: 64 * 1024 * 1024 });
  return `scrypt$${N}$${R}$${P}$${salt.toString("base64url")}$${key.toString("base64url")}`;
}

function ask(question, { hidden = false } = {}) {
  return new Promise((resolve) => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    if (hidden) {
      rl._writeToOutput = (s) => {
        if (s.includes(question)) rl.output.write(s);
        else if (s.includes("\n") || s.includes("\r")) rl.output.write("\n");
        else rl.output.write("*".repeat(s.length));
      };
    }
    rl.question(question, (answer) => {
      rl.close();
      resolve(answer.trim());
    });
  });
}

loadEnv();

const fullName = (await ask("Admin full name: ")) || "RR Dental Admin";
const email = (await ask("Admin email: ")).toLowerCase();
if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
  console.error("❌ That doesn't look like an email address.");
  process.exit(1);
}
const password = await ask("Password (min 8 characters): ", { hidden: true });
if (password.length < 8) {
  console.error("❌ Password must be at least 8 characters.");
  process.exit(1);
}
const confirm = await ask("Confirm password: ", { hidden: true });
if (confirm !== password) {
  console.error("❌ Passwords don't match.");
  process.exit(1);
}

const conn = await connect();
const hash = await hashPassword(password);
const [existing] = await conn.query("SELECT id FROM users WHERE email = ? LIMIT 1", [email]);

if (existing.length) {
  await conn.query(
    "UPDATE users SET full_name = ?, password_hash = ?, role = 'admin', is_active = 1 WHERE id = ?",
    [fullName, hash, existing[0].id]
  );
  await conn.query("DELETE FROM sessions WHERE user_id = ?", [existing[0].id]);
  console.log(`✅ ${email} already existed — promoted to admin and password updated.`);
} else {
  await conn.query(
    "INSERT INTO users (full_name, email, password_hash, role) VALUES (?, ?, ?, 'admin')",
    [fullName, email, hash]
  );
  console.log(`✅ Admin created: ${email}`);
}
console.log("   Sign in at /login — admins land on /admin.");
await conn.end();
