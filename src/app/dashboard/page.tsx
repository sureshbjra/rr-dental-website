import type { Metadata } from "next";
import { Suspense } from "react";
import { CalendarDays, FileScan, Mail, Phone, ShieldCheck, UserRound } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { formatDate, formatDateTime, roleLabel } from "@/lib/format";
import { Panel, PortalFrame, PortalLoading } from "@/components/portal/portal-frame";
import { ChangePasswordForm } from "@/components/portal/change-password-form";
import { TransitionLink } from "@/components/animations/transition-link";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "My dashboard",
  description: "Your RR Dental patient dashboard.",
  robots: { index: false },
};

export default function Page() {
  // The session cookie is read at request time, so the whole dashboard streams in behind Suspense.
  return (
    <Suspense fallback={<PortalLoading label="Loading your dashboard…" />}>
      <Dashboard />
    </Suspense>
  );
}

async function Dashboard() {
  const user = await requireUser();
  const firstName = user.fullName.split(/\s+/)[0];

  const profile = [
    { Icon: UserRound, label: "Name", value: user.fullName },
    { Icon: Mail, label: "Email", value: user.email },
    { Icon: Phone, label: "Mobile", value: user.phone ?? "Not on file" },
    { Icon: ShieldCheck, label: "Account type", value: roleLabel[user.role] },
  ];

  return (
    <PortalFrame user={user} active="dashboard">
      <p className="font-ui text-caption tracking-[0.2em] text-cyan/80">PATIENT PORTAL</p>
      <h1 className="font-display text-display-m mt-3">Hello, {firstName}.</h1>
      <p className="mt-3 text-mist/55">
        Member since {formatDate(user.createdAt)} · Last sign-in {formatDateTime(user.lastLoginAt)}
      </p>

      <div className="mt-10 grid gap-6 lg:grid-cols-[1.2fr_1fr]">
        <Panel title="Upcoming appointments" description="Visits booked with the clinic appear here.">
          <div className="flex flex-col items-start gap-4 rounded-2xl border border-dashed border-mist/15 p-6">
            <CalendarDays className="size-6 text-cyan" aria-hidden />
            <p className="text-mist/65">You have no upcoming appointments.</p>
            <Button asChild size="sm">
              <TransitionLink href="/appointment">Book a visit</TransitionLink>
            </Button>
          </div>
        </Panel>

        <Panel title="Your details" description="Ask the clinic to update anything that’s wrong.">
          <dl className="space-y-4">
            {profile.map(({ Icon, label, value }) => (
              <div key={label} className="flex items-center gap-4">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-mist/[0.05]">
                  <Icon className="size-[1.05rem] text-cyan" aria-hidden />
                </span>
                <div className="min-w-0">
                  <dt className="text-caption text-mist/45">{label}</dt>
                  <dd className="truncate">{value}</dd>
                </div>
              </div>
            ))}
          </dl>
        </Panel>

        <Panel title="Scans & treatment plan" description="Your 3D scans, X-rays and plan notes from your doctor.">
          <div className="flex items-center gap-4 rounded-2xl border border-dashed border-mist/15 p-6 text-mist/60">
            <FileScan className="size-6 shrink-0 text-cyan" aria-hidden />
            Nothing shared yet — your doctor will add these after your visit.
          </div>
        </Panel>

        <Panel title="Change password" description="Changing it signs you out on your other devices.">
          <ChangePasswordForm />
        </Panel>
      </div>
    </PortalFrame>
  );
}
