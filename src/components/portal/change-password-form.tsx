"use client";

import { useRef, useState, useTransition } from "react";
import { CircleCheck, LoaderCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { changePasswordAction } from "@/app/actions/auth";
import { inputClass, labelClass } from "@/components/portal/styles";

export function ChangePasswordForm() {
  const form = useRef<HTMLFormElement>(null);
  const [pending, start] = useTransition();
  const [result, setResult] = useState<{ ok: boolean; text: string }>();

  return (
    <form
      ref={form}
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        const next = String(data.get("next"));
        if (next !== String(data.get("confirm"))) {
          setResult({ ok: false, text: "The new passwords don’t match." });
          return;
        }
        start(async () => {
          const res = await changePasswordAction({ current: String(data.get("current")), next });
          setResult(res.ok ? { ok: true, text: res.message ?? "Password updated." } : { ok: false, text: res.error });
          if (res.ok) form.current?.reset();
        });
      }}
    >
      <div>
        <label className={labelClass} htmlFor="pw-current">Current password</label>
        <input id="pw-current" name="current" type="password" autoComplete="current-password" required className={inputClass} />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className={labelClass} htmlFor="pw-next">New password</label>
          <input id="pw-next" name="next" type="password" autoComplete="new-password" minLength={8} required className={inputClass} />
        </div>
        <div>
          <label className={labelClass} htmlFor="pw-confirm">Confirm new password</label>
          <input id="pw-confirm" name="confirm" type="password" autoComplete="new-password" minLength={8} required className={inputClass} />
        </div>
      </div>
      {result && (
        <p role={result.ok ? "status" : "alert"} className={result.ok ? "flex items-center gap-2 text-sm text-cyan" : "text-sm text-red-300"}>
          {result.ok && <CircleCheck className="size-4" aria-hidden />}
          {result.text}
        </p>
      )}
      <Button type="submit" disabled={pending} aria-busy={pending}>
        {pending && <LoaderCircle className="animate-spin" />} {pending ? "Updating…" : "Update password"}
      </Button>
    </form>
  );
}
