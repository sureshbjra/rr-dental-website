import "server-only";
import { headers } from "next/headers";
import type { RowDataPacket } from "mysql2";
import { db } from "@/lib/db";
import { newToken, sha256 } from "@/lib/crypto";
import { clientIp } from "@/lib/session";

export const RESET_LINK_MINUTES = 60;

/** Public origin for links. Set APP_URL in production so links never depend on the request's Host header. */
async function siteOrigin() {
  if (process.env.APP_URL) return process.env.APP_URL.replace(/\/$/, "");
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const local = /^(localhost|127\.|\[::1\])/.test(host);
  const proto = h.get("x-forwarded-proto") ?? (local ? "http" : "https");
  return `${proto}://${host}${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}`;
}

/**
 * Issues a new reset link for a user, stores it in `password_resets` (with its URL, who asked and
 * when it expires) and returns the URL. Any earlier unused link for the same user stops working.
 */
export async function issueResetLink(userId: number, by: { kind: "self" } | { kind: "admin"; adminId: number }) {
  const token = newToken();
  const url = `${await siteOrigin()}/reset-password?token=${token}`;

  await db.query(
    "UPDATE password_resets SET expires_at = UTC_TIMESTAMP() WHERE user_id = ? AND used_at IS NULL AND expires_at > UTC_TIMESTAMP()",
    [userId]
  );
  await db.query(
    `INSERT INTO password_resets (user_id, token_hash, reset_url, requested_by, requested_by_user_id, requested_ip, expires_at)
     VALUES (?, ?, ?, ?, ?, ?, DATE_ADD(UTC_TIMESTAMP(), INTERVAL ? MINUTE))`,
    [userId, sha256(token), url, by.kind, by.kind === "admin" ? by.adminId : null, await clientIp(), RESET_LINK_MINUTES]
  );
  return url;
}

/** The account a reset token belongs to, if the link is still valid. */
export async function findValidReset(token: string) {
  const [rows] = await db.query<RowDataPacket[]>(
    `SELECT pr.id, u.email, u.full_name
       FROM password_resets pr JOIN users u ON u.id = pr.user_id
      WHERE pr.token_hash = ? AND pr.used_at IS NULL AND pr.expires_at > UTC_TIMESTAMP() AND u.is_active = 1
      LIMIT 1`,
    [sha256(token)]
  );
  return rows[0] ? { email: rows[0].email as string, fullName: rows[0].full_name as string } : null;
}

/**
 * Sets the new password, marks the link used and signs the account out everywhere — all in one
 * transaction, so a link can never be used twice. Returns false if the link is invalid or expired.
 */
export async function consumeReset(token: string, newPasswordHash: string) {
  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();
    const [rows] = await conn.query<RowDataPacket[]>(
      `SELECT pr.id, pr.user_id
         FROM password_resets pr JOIN users u ON u.id = pr.user_id
        WHERE pr.token_hash = ? AND pr.used_at IS NULL AND pr.expires_at > UTC_TIMESTAMP() AND u.is_active = 1
        FOR UPDATE`,
      [sha256(token)]
    );
    const row = rows[0];
    if (!row) {
      await conn.rollback();
      return false;
    }
    await conn.query("UPDATE users SET password_hash = ? WHERE id = ?", [newPasswordHash, row.user_id]);
    await conn.query("UPDATE password_resets SET used_at = UTC_TIMESTAMP() WHERE id = ?", [row.id]);
    await conn.query("DELETE FROM sessions WHERE user_id = ?", [row.user_id]);
    await conn.commit();
    return true;
  } catch (error) {
    await conn.rollback();
    throw error;
  } finally {
    conn.release();
  }
}
