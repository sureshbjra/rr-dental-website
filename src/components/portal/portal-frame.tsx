import Link from "next/link";
import { LayoutDashboard, LogOut, ShieldCheck } from "lucide-react";
import { Logo } from "@/components/ui/logo";
import { signOutAction } from "@/app/actions/auth";
import { roleLabel } from "@/lib/format";
import type { SessionUser } from "@/lib/session";
import { cn } from "@/lib/utils";

/** Signed-in chrome shared by /dashboard and /admin. */
export function PortalFrame({ user, active, children }: { user: SessionUser; active: "dashboard" | "admin"; children: React.ReactNode }) {
  const links = [
    { href: "/dashboard", key: "dashboard", label: "My dashboard", Icon: LayoutDashboard },
    ...(user.role === "admin" ? [{ href: "/admin", key: "admin", label: "Admin", Icon: ShieldCheck }] : []),
  ];
  const initials = user.fullName
    .split(/\s+/)
    .map((p) => p[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  return (
    <div className="min-h-dvh bg-navy text-mist">
      <div aria-hidden className="pointer-events-none fixed inset-0 [background:radial-gradient(48rem_30rem_at_85%_-10%,rgb(56_189_248/0.12),transparent_70%)]" />
      <header className="sticky top-0 z-20 border-b border-mist/[0.08] bg-navy/80 backdrop-blur-xl">
        <div className="mx-auto flex h-18 max-w-7xl items-center gap-6 px-[var(--gutter)]">
          <Link href="/" aria-label="RR Dental — home" className="shrink-0">
            <Logo />
          </Link>
          <nav aria-label="Portal" className="flex items-center gap-1">
            {links.map(({ href, key, label, Icon }) => (
              <Link
                key={key}
                href={href}
                aria-current={active === key ? "page" : undefined}
                className={cn(
                  "font-ui inline-flex h-10 items-center gap-2 rounded-full px-4 text-sm transition-colors",
                  active === key ? "bg-mist/[0.09] text-mist" : "text-mist/55 hover:text-mist"
                )}
              >
                <Icon className="size-4" aria-hidden />
                <span className="hidden sm:inline">{label}</span>
              </Link>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-3">
            <div className="hidden text-right md:block">
              <p className="font-ui text-sm leading-tight">{user.fullName}</p>
              <p className="text-caption text-mist/45">{roleLabel[user.role]}</p>
            </div>
            <span aria-hidden className="font-ui flex size-10 items-center justify-center rounded-full border border-cyan/30 bg-cyan/10 text-sm text-cyan">
              {initials}
            </span>
            <form action={signOutAction}>
              <button
                type="submit"
                className="font-ui inline-flex h-10 items-center gap-2 rounded-full border border-mist/15 px-4 text-sm text-mist/70 transition-colors hover:border-mist/40 hover:text-mist"
              >
                <LogOut className="size-4" aria-hidden />
                <span className="hidden sm:inline">Sign out</span>
              </button>
            </form>
          </div>
        </div>
      </header>
      <div className="relative mx-auto max-w-7xl px-[var(--gutter)] py-10 lg:py-14">{children}</div>
    </div>
  );
}

export function PortalLoading({ label }: { label: string }) {
  return (
    <div className="flex min-h-dvh items-center justify-center bg-navy text-mist/60" role="status">
      <span className="mr-3 size-4 animate-spin rounded-full border-2 border-cyan/30 border-t-cyan" aria-hidden />
      {label}
    </div>
  );
}

export function Panel({ title, description, children, className }: { title?: string; description?: string; children: React.ReactNode; className?: string }) {
  return (
    <section className={cn("rounded-3xl border border-mist/[0.08] bg-mist/[0.03] p-6 lg:p-7", className)}>
      {title && <h2 className="font-display text-xl">{title}</h2>}
      {description && <p className="text-caption mt-1.5 text-mist/50">{description}</p>}
      <div className={cn(title && "mt-6")}>{children}</div>
    </section>
  );
}
