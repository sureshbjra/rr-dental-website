"use client";

import { useState, useTransition } from "react";
import { KeyRound, LoaderCircle, LogOut, Power } from "lucide-react";
import {
  createResetLinkAction,
  setUserActiveAction,
  setUserRoleAction,
  signOutUserEverywhereAction,
} from "@/app/admin/actions";
import { CopyButton } from "@/components/portal/copy-button";
import type { ActionResult } from "@/lib/action-result";
import { cn } from "@/lib/utils";

type Props = { userId: number; role: string; isActive: boolean; activeSessions: number; isSelf: boolean };

const iconButton =
  "inline-flex size-8 items-center justify-center rounded-full border border-mist/12 text-mist/60 transition-colors hover:border-cyan/50 hover:text-cyan disabled:pointer-events-none disabled:opacity-35";

/** Role picker + per-user actions in the admin users table. */
export function UserRowActions({ userId, role, isActive, activeSessions, isSelf }: Props) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string>();
  const [resetUrl, setResetUrl] = useState<string>();

  const run = (fn: () => Promise<ActionResult<{ resetUrl: string }>>) =>
    start(async () => {
      setError(undefined);
      const res = await fn();
      if (!res.ok) setError(res.error);
      else if (res.resetUrl) setResetUrl(res.resetUrl);
    });

  return (
    <div className="flex flex-col items-end gap-2">
      <div className="flex items-center gap-1.5">
        {pending && <LoaderCircle className="size-4 animate-spin text-cyan" aria-label="Saving" />}
        <select
          aria-label="Role"
          value={role}
          disabled={pending || isSelf}
          onChange={(e) => run(() => setUserRoleAction(userId, e.target.value))}
          className="font-ui h-8 rounded-full border border-mist/12 bg-navy/60 px-3 text-xs text-mist outline-none focus:border-cyan disabled:opacity-50"
        >
          <option value="patient">Patient</option>
          <option value="doctor">Doctor</option>
          <option value="admin">Admin</option>
        </select>
        <button
          type="button"
          title="Create a password reset link"
          aria-label="Create a password reset link"
          disabled={pending || !isActive}
          onClick={() => run(() => createResetLinkAction(userId))}
          className={iconButton}
        >
          <KeyRound className="size-3.5" />
        </button>
        <button
          type="button"
          title="Sign out of all devices"
          aria-label="Sign out of all devices"
          disabled={pending || activeSessions === 0}
          onClick={() => run(() => signOutUserEverywhereAction(userId))}
          className={iconButton}
        >
          <LogOut className="size-3.5" />
        </button>
        <button
          type="button"
          title={isActive ? "Disable account" : "Enable account"}
          aria-label={isActive ? "Disable account" : "Enable account"}
          disabled={pending || isSelf}
          onClick={() => {
            if (isActive && !window.confirm("Disable this account? They will be signed out and can’t sign in until re-enabled.")) return;
            run(() => setUserActiveAction(userId, !isActive));
          }}
          className={cn(iconButton, isActive ? "hover:border-red-400/60 hover:text-red-300" : "border-cyan/40 text-cyan")}
        >
          <Power className="size-3.5" />
        </button>
      </div>
      {error && <p role="alert" className="text-xs text-red-300">{error}</p>}
      {resetUrl && (
        <div className="flex max-w-[22rem] items-center gap-2">
          <code className="min-w-0 flex-1 truncate rounded-lg bg-navy/60 px-2.5 py-1.5 text-[0.7rem] text-mist/65">{resetUrl}</code>
          <CopyButton value={resetUrl} label="Copy" />
        </div>
      )}
    </div>
  );
}
