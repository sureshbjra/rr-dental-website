import "server-only";
import type { RowDataPacket } from "mysql2";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import type { Role } from "@/lib/session";

export type AdminStats = {
  totalUsers: number;
  patients: number;
  doctors: number;
  admins: number;
  disabled: number;
  signedIn: number;
  openResets: number;
};

export type AdminUserRow = {
  id: number;
  fullName: string;
  email: string;
  phone: string | null;
  role: Role;
  isActive: boolean;
  activeSessions: number;
  createdAt: Date;
  lastLoginAt: Date | null;
};

export type ResetStatus = "active" | "used" | "expired";
export type AdminResetRow = {
  id: number;
  fullName: string;
  email: string;
  resetUrl: string;
  requestedBy: "self" | "admin";
  requestedByName: string | null;
  status: ResetStatus;
  createdAt: Date;
  expiresAt: Date;
  usedAt: Date | null;
};

// Every getter re-checks the admin session, so none of them can be called from an unauthenticated path.

export async function getAdminStats(): Promise<AdminStats> {
  await requireAdmin();
  const [[row]] = await db.query<RowDataPacket[]>(
    `SELECT
       (SELECT COUNT(*) FROM users)                                   AS total_users,
       (SELECT COUNT(*) FROM users WHERE role = 'patient')            AS patients,
       (SELECT COUNT(*) FROM users WHERE role = 'doctor')             AS doctors,
       (SELECT COUNT(*) FROM users WHERE role = 'admin')              AS admins,
       (SELECT COUNT(*) FROM users WHERE is_active = 0)               AS disabled,
       (SELECT COUNT(DISTINCT user_id) FROM sessions WHERE expires_at > UTC_TIMESTAMP()) AS signed_in,
       (SELECT COUNT(*) FROM password_resets WHERE used_at IS NULL AND expires_at > UTC_TIMESTAMP()) AS open_resets`
  );
  return {
    totalUsers: Number(row.total_users),
    patients: Number(row.patients),
    doctors: Number(row.doctors),
    admins: Number(row.admins),
    disabled: Number(row.disabled),
    signedIn: Number(row.signed_in),
    openResets: Number(row.open_resets),
  };
}

export async function listUsers(): Promise<AdminUserRow[]> {
  await requireAdmin();
  const [rows] = await db.query<RowDataPacket[]>(
    `SELECT u.id, u.full_name, u.email, u.phone, u.role, u.is_active, u.created_at, u.last_login_at,
            (SELECT COUNT(*) FROM sessions s WHERE s.user_id = u.id AND s.expires_at > UTC_TIMESTAMP()) AS active_sessions
       FROM users u
      ORDER BY u.created_at DESC
      LIMIT 500`
  );
  return rows.map((r) => ({
    id: Number(r.id),
    fullName: r.full_name,
    email: r.email,
    phone: r.phone,
    role: r.role,
    isActive: Boolean(r.is_active),
    activeSessions: Number(r.active_sessions),
    createdAt: r.created_at,
    lastLoginAt: r.last_login_at,
  }));
}

export async function listResets(): Promise<AdminResetRow[]> {
  await requireAdmin();
  const [rows] = await db.query<RowDataPacket[]>(
    `SELECT pr.id, u.full_name, u.email, pr.reset_url, pr.requested_by, a.full_name AS requested_by_name,
            pr.created_at, pr.expires_at, pr.used_at,
            CASE WHEN pr.used_at IS NOT NULL THEN 'used'
                 WHEN pr.expires_at <= UTC_TIMESTAMP() THEN 'expired'
                 ELSE 'active' END AS status
       FROM password_resets pr
       JOIN users u ON u.id = pr.user_id
       LEFT JOIN users a ON a.id = pr.requested_by_user_id
      ORDER BY pr.created_at DESC
      LIMIT 50`
  );
  return rows.map((r) => ({
    id: Number(r.id),
    fullName: r.full_name,
    email: r.email,
    resetUrl: r.reset_url,
    requestedBy: r.requested_by,
    requestedByName: r.requested_by_name,
    status: r.status,
    createdAt: r.created_at,
    expiresAt: r.expires_at,
    usedAt: r.used_at,
  }));
}
