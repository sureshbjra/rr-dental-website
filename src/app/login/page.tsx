import type { Metadata } from "next";
import { CalendarDays, FileScan, ShieldCheck } from "lucide-react";
import { TransitionLink } from "@/components/animations/transition-link";
import { LoginForm } from "@/components/auth/login-form";
import { Logo } from "@/components/ui/logo";
import { phoneHref, siteConfig } from "@/config/site";

export const metadata: Metadata = {
  title: "Patient sign in",
  description: "Sign in to the RR Dental patient portal to see your appointments, scans and treatment plan.",
  robots: { index: false },
};

const perks = [
  { Icon: CalendarDays, title: "Appointments", text: "See, confirm or reschedule your visits." },
  { Icon: FileScan, title: "Scans & X-rays", text: "Your 3D scans and images in one place." },
  { Icon: ShieldCheck, title: "Treatment plan", text: "Every step, cost and note from your doctor." },
];

/** Standalone sign-in page: the site nav and footer are hidden here (see SiteShell). */
export default function Page() {
  return (
    <div className="relative isolate grid min-h-dvh bg-navy text-mist lg:grid-cols-[1.05fr_1fr]">
      {/* ------------------------------------------------ brand side */}
      <aside className="relative hidden overflow-hidden border-r border-mist/[0.07] lg:flex lg:flex-col">
        <div aria-hidden className="pointer-events-none absolute inset-0 [background:radial-gradient(46rem_34rem_at_30%_42%,rgb(56_189_248/0.16),transparent_68%),linear-gradient(160deg,#0b3159_0%,#071b35_70%)]" />
        {/* Fine scan grid */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 opacity-[0.35] [background-image:linear-gradient(rgb(167_221_255/0.06)_1px,transparent_1px),linear-gradient(90deg,rgb(167_221_255/0.06)_1px,transparent_1px)] [background-size:44px_44px] [mask-image:radial-gradient(ellipse_at_40%_45%,black,transparent_75%)]"
        />

        <div className="relative flex h-full min-h-dvh flex-col px-[clamp(2.5rem,5vw,5rem)] py-10">
          <TransitionLink href="/" aria-label={`${siteConfig.name} — home`} className="w-fit">
            <Logo />
          </TransitionLink>

          {/* Scanning tooth */}
          <div className="relative mx-auto my-auto aspect-square my-8 w-[min(22rem,62%,40svh)]" aria-hidden>
            <div className="absolute inset-[12%] rounded-full bg-cyan/10 blur-3xl" />
            <svg viewBox="0 0 32 32" fill="none" className="relative size-full text-ice/80 drop-shadow-[0_0_24px_rgb(56_189_248/0.35)]">
              <path
                d="M9.2 4.6c-2.6 0-4.4 2.1-4.3 4.9.1 2.7 1.3 4.9 2.2 7.3.8 2.3.9 5.4 1.7 8.1.5 1.8 2.4 2.3 3 .3.6-2.1.9-4.6 2.2-5.9.8-.8 3-.8 3.8 0 1.3 1.3 1.6 3.8 2.2 5.9.6 2 2.5 1.5 3-.3.8-2.7.9-5.8 1.7-8.1.9-2.4 2.1-4.6 2.2-7.3.1-2.8-1.7-4.9-4.3-4.9-2.3 0-3.9 1.5-6.8 1.5S11.5 4.6 9.2 4.6Z"
                stroke="currentColor"
                strokeWidth="0.35"
                strokeLinejoin="round"
              />
            </svg>
            {/* Sweeping scan line */}
            <div className="login-scan absolute inset-x-[-8%] top-[12%] h-px bg-cyan shadow-[0_0_18px_3px_rgb(56_189_248/0.65)]">
              <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-cyan/15 to-transparent" />
            </div>
            {/* Corner brackets */}
            {["top-0 left-0 border-t border-l", "top-0 right-0 border-t border-r", "bottom-0 left-0 border-b border-l", "right-0 bottom-0 border-r border-b"].map((c) => (
              <span key={c} className={`absolute size-6 border-cyan/50 ${c}`} />
            ))}
            <span className="font-ui tabular absolute -bottom-9 left-0 text-[0.7rem] tracking-[0.2em] text-cyan/70">SECURE PATIENT ACCESS</span>
          </div>

          <div>
            <p className="font-display text-display-s max-w-[14ch]">Your smile, on record.</p>
            <ul className="mt-7 grid gap-4 xl:grid-cols-3">
              {perks.map(({ Icon, title, text }) => (
                <li key={title} className="rounded-2xl border border-mist/[0.08] bg-mist/[0.03] p-4">
                  <Icon className="size-5 text-cyan" aria-hidden />
                  <p className="font-ui mt-3 text-sm">{title}</p>
                  <p className="text-caption mt-1 text-mist/55">{text}</p>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </aside>

      {/* ------------------------------------------------ form side */}
      <section className="relative flex flex-col px-[var(--gutter)] py-8 lg:px-[clamp(2.5rem,5vw,5rem)] lg:py-10">
        <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 [background:radial-gradient(36rem_26rem_at_80%_0%,rgb(56_189_248/0.1),transparent_70%)] lg:hidden" />
        <div className="flex items-center justify-between">
          <TransitionLink href="/" aria-label={`${siteConfig.name} — home`} className="lg:invisible">
            <Logo />
          </TransitionLink>
          <TransitionLink href="/" className="font-ui text-sm text-mist/55 transition-colors hover:text-mist">
            Back to site
          </TransitionLink>
        </div>

        <div className="flex flex-1 items-center justify-center py-14">
          <LoginForm />
        </div>

        <p className="text-caption text-center text-mist/40 lg:text-left">
          Need help? Call{" "}
          <a href={phoneHref} className="text-mist/65 hover:text-cyan">
            {siteConfig.phone}
          </a>{" "}
          ·{" "}
          {process.env.STATIC_EXPORT === "true"
            ? "Preview only — sign-in runs on the live server, not this preview."
            : "Email sign-in is live; mobile OTP and social sign-in are coming soon."}
        </p>
      </section>
    </div>
  );
}
