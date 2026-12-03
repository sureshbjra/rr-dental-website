import type { Metadata } from "next";
import { Suspense } from "react";
import { requireAdmin } from "@/lib/auth";
import { getAdminStats, listResets, listUsers, type ResetStatus } from "@/lib/admin-data";
import { formatDateTime, roleLabel } from "@/lib/format";
import { Panel, PortalFrame, PortalLoading } from "@/components/portal/portal-frame";
import { CopyButton } from "@/components/portal/copy-button";
import { CreateUserForm } from "@/components/admin/create-user-form";
import { UserRowActions } from "@/components/admin/user-row-actions";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Admin dashboard",
  robots: { index: false },
};

export default function Page() {
  return (
    <Suspense fallback={<PortalLoading label="Loading admin dashboard…" />}>
      <AdminDashboard />
    </Suspense>
  );
}

const statusStyle: Record<ResetStatus, string> = {
  active: "border-cyan/40 bg-cyan/10 text-cyan",
  used: "border-emerald-400/30 bg-emerald-400/10 text-emerald-300",
  expired: "border-mist/15 bg-mist/[0.04] text-mist/45",
};

async function AdminDashboard() {
  const admin = await requireAdmin();
  const [stats, users, resets] = await Promise.all([getAdminStats(), listUsers(), listResets()]);

  const tiles = [
    { label: "Total users", value: stats.totalUsers },
    { label: "Patients", value: stats.patients },
    { label: "Doctors", value: stats.doctors },
    { label: "Admins", value: stats.admins },
    { label: "Signed in now", value: stats.signedIn },
    { label: "Open reset links", value: stats.openResets },
    { label: "Disabled", value: stats.disabled },
  ];

  return (
    <PortalFrame user={admin} active="admin">
      <p className="font-ui text-caption tracking-[0.2em] text-cyan/80">CLINIC ADMIN</p>
      <h1 className="font-display text-display-m mt-3">Admin dashboard</h1>
      <p className="mt-3 text-mist/55">Manage patient and staff accounts, roles and password reset links.</p>

      <ul className="mt-10 grid grid-cols-2 gap-3 sm:grid-cols-4 xl:grid-cols-7">
        {tiles.map((t) => (
          <li key={t.label} className="rounded-2xl border border-mist/[0.08] bg-mist/[0.03] p-4">
            <p className="text-caption text-mist/50">{t.label}</p>
            <p className="font-display tabular mt-2 text-3xl">{t.value}</p>
          </li>
        ))}
      </ul>

      <div className="mt-6 grid items-start gap-6 xl:grid-cols-[1fr_22rem]">
        <Panel title="Users" description={`${users.length} account${users.length === 1 ? "" : "s"}, newest first.`}>
          <div className="-mx-6 overflow-x-auto lg:-mx-7">
            <table className="w-full min-w-[48rem] text-left text-sm">
              <thead className="text-caption text-mist/45">
                <tr className="border-b border-mist/[0.08]">
                  <th className="px-6 py-3 font-normal lg:pl-7">Name</th>
                  <th className="px-3 py-3 font-normal">Status</th>
                  <th className="px-3 py-3 font-normal">Last sign-in</th>
                  <th className="px-6 py-3 text-right font-normal lg:pr-7">Role & actions</th>
                </tr>
              </thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u.id} className="border-b border-mist/[0.05] align-top last:border-0">
                    <td className="px-6 py-4 lg:pl-7">
                      <p className="font-ui">
                        {u.fullName}
                        {u.id === admin.id && <span className="text-caption ml-2 text-cyan/80">(you)</span>}
                      </p>
                      <p className="text-caption mt-0.5 text-mist/50">{u.email}</p>
                      {u.phone && <p className="text-caption text-mist/40">{u.phone}</p>}
                    </td>
                    <td className="px-3 py-4">
                      <span
                        className={cn(
                          "font-ui inline-flex rounded-full border px-2.5 py-0.5 text-xs",
                          u.isActive ? "border-cyan/30 text-cyan" : "border-red-400/30 text-red-300"
                        )}
                      >
                        {u.isActive ? "Active" : "Disabled"}
                      </span>
                      <p className="text-caption mt-1.5 text-mist/40">
                        {roleLabel[u.role]} · {u.activeSessions} session{u.activeSessions === 1 ? "" : "s"}
                      </p>
                    </td>
                    <td className="text-caption px-3 py-4 text-mist/60">
                      {u.lastLoginAt ? formatDateTime(u.lastLoginAt) : "Never"}
                      <p className="text-mist/35">Joined {formatDateTime(u.createdAt)}</p>
                    </td>
                    <td className="px-6 py-4 lg:pr-7">
                      <UserRowActions
                        userId={u.id}
                        role={u.role}
                        isActive={u.isActive}
                        activeSessions={u.activeSessions}
                        isSelf={u.id === admin.id}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>

        <Panel title="Add a user" description="Leave the password empty to create a set-password link instead.">
          <CreateUserForm />
        </Panel>
      </div>

      <Panel
        className="mt-6"
        title="Password reset links"
        description="Every link requested by a patient or created here. Links work once and expire after 60 minutes — no email service is connected yet, so share active links with the patient yourself."
      >
        {resets.length === 0 ? (
          <p className="text-mist/50">No reset links yet.</p>
        ) : (
          <div className="-mx-6 overflow-x-auto lg:-mx-7">
            <table className="w-full min-w-[56rem] text-left text-sm">
              <thead className="text-caption text-mist/45">
                <tr className="border-b border-mist/[0.08]">
                  <th className="px-6 py-3 font-normal lg:pl-7">For</th>
                  <th className="px-3 py-3 font-normal">Status</th>
                  <th className="px-3 py-3 font-normal">Requested</th>
                  <th className="px-3 py-3 font-normal">Expires / used</th>
                  <th className="px-6 py-3 font-normal lg:pr-7">Reset URL</th>
                </tr>
              </thead>
              <tbody>
                {resets.map((r) => (
                  <tr key={r.id} className="border-b border-mist/[0.05] last:border-0">
                    <td className="px-6 py-3.5 lg:pl-7">
                      <p className="font-ui">{r.fullName}</p>
                      <p className="text-caption text-mist/50">{r.email}</p>
                    </td>
                    <td className="px-3 py-3.5">
                      <span className={cn("font-ui inline-flex rounded-full border px-2.5 py-0.5 text-xs capitalize", statusStyle[r.status])}>{r.status}</span>
                    </td>
                    <td className="text-caption px-3 py-3.5 text-mist/60">
                      {formatDateTime(r.createdAt)}
                      <p className="text-mist/40">{r.requestedBy === "admin" ? `by ${r.requestedByName ?? "admin"}` : "by patient"}</p>
                    </td>
                    <td className="text-caption px-3 py-3.5 text-mist/60">{r.usedAt ? `Used ${formatDateTime(r.usedAt)}` : formatDateTime(r.expiresAt)}</td>
                    <td className="px-6 py-3.5 lg:pr-7">
                      <div className="flex max-w-[26rem] items-center gap-2">
                        <code className={cn("min-w-0 flex-1 truncate rounded-lg bg-navy/60 px-2.5 py-1.5 text-[0.7rem]", r.status === "active" ? "text-mist/70" : "text-mist/30 line-through")}>
                          {r.resetUrl}
                        </code>
                        {r.status === "active" && <CopyButton value={r.resetUrl} label="Copy" />}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
    </PortalFrame>
  );
}
