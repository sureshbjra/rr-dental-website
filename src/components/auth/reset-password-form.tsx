"use client";

import { useState, useTransition } from "react";
import { CircleCheck, Eye, EyeOff, LoaderCircle, Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { TransitionLink } from "@/components/animations/transition-link";
import { resetPasswordAction } from "@/app/actions/auth";

const fieldClass =
  "h-13 w-full rounded-xl border border-mist/15 bg-navy/40 pl-11 pr-12 text-[0.95rem] text-mist outline-none transition-[border-color,box-shadow] placeholder:text-mist/30 hover:border-mist/30 focus:border-cyan focus:ring-4 focus:ring-cyan/15";

export function ResetPasswordForm({ token, email }: { token: string; email: string }) {
  const [pending, start] = useTransition();
  const [show, setShow] = useState(false);
  const [error, setError] = useState<string>();
  const [done, setDone] = useState<string>();

  if (done) {
    return (
      <div role="status" className="rounded-2xl border border-cyan/25 bg-cyan/[0.06] p-6">
        <CircleCheck className="size-7 text-cyan" aria-hidden />
        <p className="mt-4 text-mist/75">{done}</p>
        <Button asChild className="mt-6 w-full">
          <TransitionLink href="/login">Go to sign in</TransitionLink>
        </Button>
      </div>
    );
  }

  return (
    <form
      noValidate
      className="space-y-5"
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        const password = String(data.get("password"));
        if (password.length < 8) return setError("Use at least 8 characters.");
        if (password !== String(data.get("confirm"))) return setError("The passwords don’t match.");
        setError(undefined);
        start(async () => {
          const res = await resetPasswordAction({ token, password });
          if (res.ok) setDone(res.message ?? "Password changed.");
          else setError(res.error);
        });
      }}
    >
      <p className="text-sm text-mist/55">
        Setting a new password for <span className="text-mist">{email}</span>.
      </p>
      {(["password", "confirm"] as const).map((name) => (
        <div key={name}>
          <label htmlFor={`rp-${name}`} className="font-ui mb-2 block text-sm text-mist/75">
            {name === "password" ? "New password" : "Confirm new password"}
          </label>
          <div className="relative">
            <Lock className="pointer-events-none absolute top-1/2 left-4 size-[1.05rem] -translate-y-1/2 text-mist/40" aria-hidden />
            <input id={`rp-${name}`} name={name} type={show ? "text" : "password"} autoComplete="new-password" className={fieldClass} placeholder="At least 8 characters" />
            {name === "password" && (
              <button
                type="button"
                onClick={() => setShow((s) => !s)}
                aria-label={show ? "Hide password" : "Show password"}
                aria-pressed={show}
                className="absolute top-1/2 right-2 flex size-9 -translate-y-1/2 items-center justify-center rounded-lg text-mist/45 hover:bg-mist/[0.06] hover:text-mist"
              >
                {show ? <EyeOff className="size-[1.05rem]" /> : <Eye className="size-[1.05rem]" />}
              </button>
            )}
          </div>
        </div>
      ))}
      {error && (
        <p role="alert" className="text-sm text-red-300">
          {error}
        </p>
      )}
      <Button type="submit" size="lg" className="w-full" disabled={pending} aria-busy={pending}>
        {pending && <LoaderCircle className="animate-spin" />} {pending ? "Saving…" : "Set new password"}
      </Button>
    </form>
  );
}
