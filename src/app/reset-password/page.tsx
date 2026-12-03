import type { Metadata } from "next";
import { Suspense } from "react";
import { TriangleAlert } from "lucide-react";
import { TransitionLink } from "@/components/animations/transition-link";
import { ResetPasswordForm } from "@/components/auth/reset-password-form";
import { Button } from "@/components/ui/button";
import { Logo } from "@/components/ui/logo";
import { findValidReset } from "@/lib/password-reset";

export const metadata: Metadata = {
  title: "Set a new password",
  robots: { index: false },
};

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default function Page({ searchParams }: { searchParams: SearchParams }) {
  return (
    <div className="relative flex min-h-dvh flex-col bg-navy px-[var(--gutter)] py-8 text-mist">
      <div aria-hidden className="pointer-events-none absolute inset-0 [background:radial-gradient(40rem_28rem_at_50%_0%,rgb(56_189_248/0.12),transparent_70%)]" />
      <div className="relative flex items-center justify-between">
        <TransitionLink href="/" aria-label="RR Dental — home">
          <Logo />
        </TransitionLink>
        <TransitionLink href="/login" className="font-ui text-sm text-mist/55 hover:text-mist">
          Back to sign in
        </TransitionLink>
      </div>
      <div className="relative flex flex-1 items-center justify-center py-14">
        <div className="w-full max-w-[27rem]">
          <h1 className="font-display text-display-m">Set a new password.</h1>
          <div className="mt-8">
            {/* The token is in the URL and checked against the database at request time. */}
            <Suspense fallback={<p className="text-mist/50">Checking your link…</p>}>
              <ResetGate searchParams={searchParams} />
            </Suspense>
          </div>
        </div>
      </div>
    </div>
  );
}

async function ResetGate({ searchParams }: { searchParams: SearchParams }) {
  const { token } = await searchParams;
  const value = typeof token === "string" ? token : "";
  const reset = value ? await findValidReset(value) : null;

  if (!reset) {
    return (
      <div role="alert" className="rounded-2xl border border-amber-300/25 bg-amber-300/[0.05] p-6">
        <TriangleAlert className="size-7 text-amber-300" aria-hidden />
        <p className="mt-4 text-mist/75">This reset link has expired, was already used, or isn’t valid. Links work once and last 60 minutes.</p>
        <Button asChild className="mt-6 w-full">
          <TransitionLink href="/login">Request a new link</TransitionLink>
        </Button>
      </div>
    );
  }
  return <ResetPasswordForm token={value} email={reset.email} />;
}
