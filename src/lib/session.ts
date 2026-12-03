import "server-only";
import { cache } from "react";
import { cookies, headers } from "next/headers";
import type { RowDataPacket } from "mysql2";
import { db } from "@/lib/db";
import { newToken, sha256 } from "@/lib/crypto";

export const SESSION_COOKIE = "rr_session";

export type Role = "patient" | "doctor" | "admin";
export type SessionUser = {
  id: number;
  fullName: string;
  email: string;
  phone: string | null;
  role: Role;
  createdAt: Date;
  lastLoginAt: Date | null;
};

export async function clientIp() {
  const h = await headers();
  return (h.get("x-forwarded-for")?.split(",")[0] ?? h.get("x-real-ip") ?? "").trim().slice(0, 64) || null;
}

/** Signs the user in on this browser: stores a hashed token in `sessions` and sets an httpOnly cookie. */
export async function createSession(userId: number, remember: boolean) {
  const token = newToken();
  const days = remember ? 30 : 1;
  const userAgent = ((await headers()).get("user-agent") ?? "").slice(0, 255);

  await db.query(
    "INSERT INTO sessions (user_id, token_hash, user_agent, ip, expires_at) VALUES (?, ?, ?, ?, DATE_ADD(UTC_TIMESTAMP(), INTERVAL ? DAY))",
    [userId, sha256(token), userAgent, await clientIp(), days]
  );

  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    // "Keep me signed in" → 30-day cookie; otherwise it ends with the browser session.
    ...(remember ? { maxAge: days * 24 * 60 * 60 } : {}),
  });
}

/** Hash of this browser's session token, or null when signed out. */
export async function currentTokenHash() {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  return token ? sha256(token) : null;
}

/** The signed-in user for this request (deduplicated per request), or null. */
export const getSessionUser = cache(async (): Promise<SessionUser | null> => {
  const tokenHash = await currentTokenHash();
  if (!tokenHash) return null;

  const [rows] = await db.query<RowDataPacket[]>(
    `SELECT u.id, u.full_name, u.email, u.phone, u.role, u.created_at, u.last_login_at
       FROM sessions s JOIN users u ON u.id = s.user_id
      WHERE s.token_hash = ? AND s.expires_at > UTC_TIMESTAMP() AND u.is_active = 1
      LIMIT 1`,
    [tokenHash]
  );
  const row = rows[0];
  if (!row) return null;
  return {
    id: Number(row.id),
    fullName: row.full_name,
    email: row.email,
    phone: row.phone,
    role: row.role,
    createdAt: row.created_at,
    lastLoginAt: row.last_login_at,
  };
});

export async function destroySession() {
  const tokenHash = await currentTokenHash();
  if (tokenHash) await db.query("DELETE FROM sessions WHERE token_hash = ?", [tokenHash]);
  (await cookies()).delete(SESSION_COOKIE);
}
