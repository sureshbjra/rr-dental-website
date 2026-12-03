"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import type { RowDataPacket } from "mysql2";
import { db } from "@/lib/db";
import { PASSWORD_MAX, PASSWORD_MIN, hashPassword, newToken, verifyPassword } from "@/lib/crypto";
import { clientIp, createSession, currentTokenHash, destroySession } from "@/lib/session";
import { consumeReset, issueResetLink } from "@/lib/password-reset";
import { homeFor, requireUser } from "@/lib/auth";
import { allowAttempt, clearAttempts } from "@/lib/rate-limit";
import type { ActionResult } from "@/lib/action-result";

const email = z.string().trim().toLowerCase().email().max(190);
const password = z.string().min(PASSWORD_MIN, `Use at least ${PASSWORD_MIN} characters.`).max(PASSWORD_MAX);

// Compared against when the email isn't found, so a wrong email takes as long as a wrong password.
let dummyHash: Promise<string> | undefined;
const getDummyHash = () => (dummyHash ??= hashPassword(newToken()));

/* ---------------------------------------------------------------- sign in */

const signInSchema = z.object({ email, password: z.string().min(1).max(PASSWORD_MAX), remember: z.boolean() });

export async function signInAction(input: z.input<typeof signInSchema>): Promise<ActionResult> {
  const parsed = signInSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Enter a valid email and password." };
  const { email: address, password: pw, remember } = parsed.data;

  const limitKey = `signin:${address}:${(await clientIp()) ?? "?"}`;
  if (!allowAttempt(limitKey, 5, 15 * 60 * 1000)) {
    return { ok: false, error: "Too many attempts. Please wait 15 minutes or reset your password." };
  }

  const [rows] = await db.query<RowDataPacket[]>(
    "SELECT id, password_hash, role, is_active FROM users WHERE email = ? LIMIT 1",
    [address]
  );
  const user = rows[0];
  const valid = await verifyPassword(pw, user?.password_hash ?? (await getDummyHash()));
  if (!user || !valid) return { ok: false, error: "That email and password don’t match our records." };
  if (!user.is_active) return { ok: false, error: "This account is disabled. Please contact the clinic." };

  clearAttempts(limitKey);
  await createSession(Number(user.id), remember);
  await db.query("UPDATE users SET last_login_at = UTC_TIMESTAMP() WHERE id = ?", [user.id]);
  redirect(homeFor(user.role));
}

export async function signOutAction() {
  await destroySession();
  redirect("/login");
}

/* ---------------------------------------------------------------- forgot password */

export async function requestPasswordResetAction(input: { email: string }): Promise<ActionResult> {
  const parsed = email.safeParse(input.email);
  if (!parsed.success) return { ok: false, error: "Enter a valid email address." };

  // Same answer whether or not the email exists, so the form can't be used to discover patients.
  const done: ActionResult = { ok: true };
  if (!allowAttempt(`reset:${(await clientIp()) ?? "?"}`, 5, 15 * 60 * 1000)) return done;

  const [rows] = await db.query<RowDataPacket[]>("SELECT id FROM users WHERE email = ? AND is_active = 1 LIMIT 1", [parsed.data]);
  if (rows[0]) {
    const url = await issueResetLink(Number(rows[0].id), { kind: "self" });
    // No email service is connected yet: the link is stored for the admin dashboard and logged in dev.
    if (process.env.NODE_ENV !== "production") console.info(`[password reset] ${parsed.data} → ${url}`);
  }
  return done;
}

/* ---------------------------------------------------------------- reset via link */

const resetSchema = z.object({ token: z.string().min(20).max(100), password });

export async function resetPasswordAction(input: z.input<typeof resetSchema>): Promise<ActionResult> {
  const parsed = resetSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Check your new password." };

  const changed = await consumeReset(parsed.data.token, await hashPassword(parsed.data.password));
  if (!changed) return { ok: false, error: "This reset link has expired or was already used. Request a new one." };
  return { ok: true, message: "Your password has been changed. Sign in with your new password." };
}

/* ---------------------------------------------------------------- change password (signed in) */

const changeSchema = z.object({ current: z.string().min(1).max(PASSWORD_MAX), next: password });

export async function changePasswordAction(input: z.input<typeof changeSchema>): Promise<ActionResult> {
  const user = await requireUser();
  const parsed = changeSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Check your new password." };

  const [rows] = await db.query<RowDataPacket[]>("SELECT password_hash FROM users WHERE id = ?", [user.id]);
  if (!rows[0] || !(await verifyPassword(parsed.data.current, rows[0].password_hash))) {
    return { ok: false, error: "Your current password is incorrect." };
  }

  await db.query("UPDATE users SET password_hash = ? WHERE id = ?", [await hashPassword(parsed.data.next), user.id]);
  // Keep this browser signed in; sign out everywhere else.
  await db.query("DELETE FROM sessions WHERE user_id = ? AND token_hash <> ?", [user.id, (await currentTokenHash()) ?? ""]);
  return { ok: true, message: "Password updated. Other devices have been signed out." };
}
