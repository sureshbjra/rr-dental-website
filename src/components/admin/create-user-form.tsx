"use client";

import { useActionState, useEffect, useRef } from "react";
import { CircleCheck, LoaderCircle, UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { createUserAction, type CreateUserResult } from "@/app/admin/actions";
import { CopyButton } from "@/components/portal/copy-button";
import { inputClass, labelClass } from "@/components/portal/styles";

export function CreateUserForm() {
  const [state, action, pending] = useActionState<CreateUserResult, FormData>(createUserAction, null);
  const form = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state?.ok) form.current?.reset();
  }, [state]);

  return (
    <form ref={form} action={action} className="space-y-4">
      <div>
        <label className={labelClass} htmlFor="nu-name">Full name</label>
        <input id="nu-name" name="fullName" required minLength={2} maxLength={120} className={inputClass} placeholder="Priya Raman" />
      </div>
      <div>
        <label className={labelClass} htmlFor="nu-email">Email</label>
        <input id="nu-email" name="email" type="email" required maxLength={190} className={inputClass} placeholder="patient@example.com" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className={labelClass} htmlFor="nu-phone">Mobile (optional)</label>
          <input id="nu-phone" name="phone" type="tel" maxLength={20} className={inputClass} placeholder="+91 98765 43210" />
        </div>
        <div>
          <label className={labelClass} htmlFor="nu-role">Role</label>
          <select id="nu-role" name="role" defaultValue="patient" className={inputClass}>
            <option value="patient">Patient</option>
            <option value="doctor">Doctor</option>
            <option value="admin">Admin</option>
          </select>
        </div>
      </div>
      <div>
        <label className={labelClass} htmlFor="nu-password">Password (optional)</label>
        <input id="nu-password" name="password" type="password" autoComplete="new-password" className={inputClass} placeholder="Leave empty to send a set-password link" />
      </div>

      {state && !state.ok && (
        <p role="alert" className="text-sm text-red-300">
          {state.error}
        </p>
      )}
      {state?.ok && (
        <div role="status" className="rounded-2xl border border-cyan/25 bg-cyan/[0.06] p-4 text-sm">
          <p className="flex items-start gap-2 text-mist/80">
            <CircleCheck className="mt-0.5 size-4 shrink-0 text-cyan" aria-hidden />
            {state.message}
          </p>
          {state.resetUrl && (
            <div className="mt-3 flex items-center gap-2">
              <code className="min-w-0 flex-1 truncate rounded-lg bg-navy/60 px-3 py-2 text-xs text-mist/70">{state.resetUrl}</code>
              <CopyButton value={state.resetUrl} />
            </div>
          )}
        </div>
      )}

      <Button type="submit" className="w-full" disabled={pending} aria-busy={pending}>
        {pending ? <LoaderCircle className="animate-spin" /> : <UserPlus />}
        {pending ? "Creating…" : "Create user"}
      </Button>
    </form>
  );
}
