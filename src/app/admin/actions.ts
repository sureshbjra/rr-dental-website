"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { ResultSetHeader } from "mysql2";
import { db, isDuplicateKey } from "@/lib/db";
import { PASSWORD_MAX, PASSWORD_MIN, hashPassword, newToken } from "@/lib/crypto";
import { requireAdmin } from "@/lib/auth";
import { issueResetLink } from "@/lib/password-reset";
import type { ActionResult } from "@/lib/action-result";

// Every action re-checks the admin session itself — never trust that the button was only shown to admins.

const role = z.enum(["patient", "doctor", "admin"]);
const id = z.coerce.number().int().positive();

/* ---------------------------------------------------------------- create user */

const createSchema = z.object({
  fullName: z.string().trim().min(2, "Enter the full name.").max(120),
  email: z.string().trim().toLowerCase().email("Enter a valid email address.").max(190),
  phone: z
    .string()
    .trim()
    .max(20)
    .regex(/^[0-9+().\s-]*$/, "Use digits and common phone punctuation only.")
    .transform((v) => v.replace(/\s+/g, " ") || null),
  role,
  password: z
    .string()
    .max(PASSWORD_MAX)
    .refine((v) => v === "" || v.length >= PASSWORD_MIN, `Use at least ${PASSWORD_MIN} characters, or leave it empty.`),
});

export type CreateUserResult = ActionResult<{ resetUrl: string }> | null;

export async function createUserAction(_prev: CreateUserResult, formData: FormData): Promise<CreateUserResult> {
  const admin = await requireAdmin();
  const parsed = createSchema.safeParse({
    fullName: formData.get("fullName") ?? "",
    email: formData.get("email") ?? "",
    phone: formData.get("phone") ?? "",
    role: formData.get("role") ?? "patient",
    password: formData.get("password") ?? "",
  });
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Check the form." };
  const { fullName, email, phone, role: newRole, password } = parsed.data;

  try {
    // No password given → store an unusable random hash and hand back a set-password link instead.
    const hash = await hashPassword(password || newToken());
    const [result] = await db.query<ResultSetHeader>(
      "INSERT INTO users (full_name, email, phone, password_hash, role) VALUES (?, ?, ?, ?, ?)",
      [fullName, email, phone, hash, newRole]
    );
    revalidatePath("/admin");
    if (password) return { ok: true, message: `${fullName} can now sign in with the password you set.` };

    const resetUrl = await issueResetLink(result.insertId, { kind: "admin", adminId: admin.id });
    return { ok: true, message: `${fullName} was added. Share this link so they can set a password (valid 60 minutes):`, resetUrl };
  } catch (error) {
    if (isDuplicateKey(error)) {
      return { ok: false, error: error.sqlMessage?.includes("phone") ? "That phone number is already registered." : "That email is already registered." };
    }
    throw error;
  }
}

/* ---------------------------------------------------------------- update role / status */

export async function setUserRoleAction(userId: number, newRole: string): Promise<ActionResult> {
  const admin = await requireAdmin();
  const target = id.parse(userId);
  const parsedRole = role.safeParse(newRole);
  if (!parsedRole.success) return { ok: false, error: "Unknown role." };
  if (target === admin.id && parsedRole.data !== "admin") return { ok: false, error: "You can’t remove your own admin access." };

  await db.query("UPDATE users SET role = ? WHERE id = ?", [parsedRole.data, target]);
  revalidatePath("/admin");
  return { ok: true };
}

export async function setUserActiveAction(userId: number, active: boolean): Promise<ActionResult> {
  const admin = await requireAdmin();
  const target = id.parse(userId);
  if (target === admin.id && !active) return { ok: false, error: "You can’t disable your own account." };

  await db.query("UPDATE users SET is_active = ? WHERE id = ?", [active ? 1 : 0, target]);
  if (!active) await db.query("DELETE FROM sessions WHERE user_id = ?", [target]);
  revalidatePath("/admin");
  return { ok: true };
}

/* ---------------------------------------------------------------- reset link / sessions */

export async function createResetLinkAction(userId: number): Promise<ActionResult<{ resetUrl: string }>> {
  const admin = await requireAdmin();
  const resetUrl = await issueResetLink(id.parse(userId), { kind: "admin", adminId: admin.id });
  revalidatePath("/admin");
  return { ok: true, resetUrl };
}

export async function signOutUserEverywhereAction(userId: number): Promise<ActionResult> {
  await requireAdmin();
  await db.query("DELETE FROM sessions WHERE user_id = ?", [id.parse(userId)]);
  revalidatePath("/admin");
  return { ok: true };
}
