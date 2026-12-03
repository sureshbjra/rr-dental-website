"use client";

import { useEffect, useId, useRef, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { ArrowLeft, ArrowRight, CircleCheck, Eye, EyeOff, LoaderCircle, Lock, Mail, Smartphone } from "lucide-react";
import { FcGoogle } from "react-icons/fc";
import { FaFacebook, FaInstagram } from "react-icons/fa6";
import type { IconType } from "react-icons";
import { Button } from "@/components/ui/button";
import { TransitionLink } from "@/components/animations/transition-link";
import { cn } from "@/lib/utils";
import { requestPasswordResetAction, signInAction } from "@/app/actions/auth";

/* ---------------------------------------------------------------- schemas */

const emailSchema = z.object({
  email: z.string().trim().email("Enter a valid email address."),
  password: z.string().min(8, "Your password has at least 8 characters."),
  remember: z.boolean(),
});
const phoneSchema = z.object({
  phone: z
    .string()
    .trim()
    .regex(/^[0-9+().\s-]+$/, "Use digits and common phone punctuation only.")
    .refine((v) => v.replace(/\D/g, "").length >= 10, "Enter a 10-digit mobile number."),
});
const resetSchema = z.object({ email: z.string().trim().email("Enter a valid email address.") });

type EmailValues = z.infer<typeof emailSchema>;
type PhoneValues = z.infer<typeof phoneSchema>;
type ResetValues = z.infer<typeof resetSchema>;

type Method = "email" | "phone";
type View = "signin" | "otp" | "reset" | "reset-sent" | "done";

/* ---------------------------------------------------------------- shared styles */

const fieldClass =
  "h-13 w-full rounded-xl border border-mist/15 bg-navy/40 pl-11 pr-4 text-[0.95rem] text-mist outline-none transition-[border-color,box-shadow,background-color] placeholder:text-mist/30 hover:border-mist/30 focus:border-cyan focus:bg-navy/60 focus:ring-4 focus:ring-cyan/15 aria-[invalid=true]:border-red-400/70";
const labelClass = "font-ui mb-2 block text-sm text-mist/75";
const iconClass = "pointer-events-none absolute top-1/2 left-4 size-[1.05rem] -translate-y-1/2 text-mist/40 transition-colors group-focus-within:text-cyan";

/** Pretend network latency so the loading state is visible in the demo. */
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <p id={id} role="alert" className="text-caption mt-2 text-red-300">
      {message}
    </p>
  );
}

/* ---------------------------------------------------------------- component */

export function LoginForm() {
  const id = useId();
  const [method, setMethod] = useState<Method>("email");
  const [view, setView] = useState<View>("signin");
  const [phoneSentTo, setPhoneSentTo] = useState("");
  const [resetSentTo, setResetSentTo] = useState("");
  const heading = useRef<HTMLHeadingElement>(null);

  // Move focus to the new heading whenever the step changes, so screen readers announce it.
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    // The code step focuses its own input instead (ready to type or paste the SMS code).
    if (view !== "otp") heading.current?.focus();
  }, [view]);

  const titles: Record<View, { title: string; sub: string }> = {
    signin: { title: "Welcome back.", sub: "Sign in to see your appointments, scans and treatment plan." },
    otp: { title: "Check your phone.", sub: `We sent a 6-digit code to ${phoneSentTo}.` },
    reset: { title: "Reset your password.", sub: "Enter the email on your patient record and we’ll send a reset link." },
    "reset-sent": { title: "Check your inbox.", sub: `If ${resetSentTo} is on file, a reset link is on its way.` },
    done: { title: "You’re signed in.", sub: "This is a preview — the live portal will open your dashboard here." },
  };

  return (
    <div className="w-full max-w-[27rem]">
      {(view === "otp" || view === "reset") && (
        <button
          type="button"
          onClick={() => setView("signin")}
          className="font-ui mb-8 inline-flex items-center gap-2 text-sm text-mist/60 transition-colors hover:text-mist"
        >
          <ArrowLeft className="size-4" /> Back to sign in
        </button>
      )}

      <h1 ref={heading} tabIndex={-1} className="font-display text-display-m outline-none">
        {titles[view].title}
      </h1>
      <p className="mt-3 text-mist/60">{titles[view].sub}</p>

      <div className="mt-9">
        {view === "signin" && (
          <>
            <SocialLogin onDone={() => setView("done")} />
            <MethodSwitch method={method} onChange={setMethod} />
            <div className="mt-7">
              {method === "email" ? (
                <EmailForm id={id} onForgot={() => setView("reset")} />
              ) : (
                <PhoneForm
                  id={id}
                  onSent={(p) => {
                    setPhoneSentTo(p);
                    setView("otp");
                  }}
                />
              )}
            </div>
          </>
        )}
        {view === "otp" && <OtpForm id={id} onDone={() => setView("done")} />}
        {view === "reset" && (
          <ResetForm
            id={id}
            onSent={(e) => {
              setResetSentTo(e);
              setView("reset-sent");
            }}
          />
        )}
        {(view === "reset-sent" || view === "done") && (
          <div role="status" className="rounded-2xl border border-cyan/25 bg-cyan/[0.06] p-6">
            <CircleCheck className="size-7 text-cyan" />
            <p className="mt-4 text-sm text-mist/70">
              {view === "reset-sent"
                ? "If that email belongs to a patient account, a reset link has been created. It works once and expires in 60 minutes — the clinic can also share it with you."
                : "Demo only — mobile OTP and social sign-in aren’t connected yet. Use email and password to sign in."}
            </p>
            <Button type="button" variant="outline" className="mt-6 w-full" onClick={() => setView("signin")}>
              {view === "done" ? "Sign out of preview" : "Back to sign in"}
            </Button>
          </div>
        )}
      </div>

      {view === "signin" && (
        <>
          <div className="my-8 flex items-center gap-4 text-caption text-mist/40">
            <span className="h-px flex-1 bg-mist/10" />
            NEW TO RR DENTAL?
            <span className="h-px flex-1 bg-mist/10" />
          </div>
          <Button asChild variant="outline" className="w-full">
            <TransitionLink href="/appointment">
              Book your first visit <ArrowRight />
            </TransitionLink>
          </Button>
          <p className="mt-6 text-center text-caption text-mist/45">
            Your account is created at your first visit. Trouble signing in?{" "}
            <TransitionLink href="/contact" className="text-mist/75 underline underline-offset-4 hover:text-cyan">
              Contact the clinic
            </TransitionLink>
            .
          </p>
        </>
      )}
    </div>
  );
}

/* ---------------------------------------------------------------- method switch */

function MethodSwitch({ method, onChange }: { method: Method; onChange: (m: Method) => void }) {
  const options: { value: Method; label: string; Icon: typeof Mail }[] = [
    { value: "email", label: "Email", Icon: Mail },
    { value: "phone", label: "Mobile OTP", Icon: Smartphone },
  ];
  return (
    <div role="radiogroup" aria-label="Sign-in method" className="relative grid grid-cols-2 rounded-full border border-mist/10 bg-navy/50 p-1">
      {/* Sliding thumb */}
      <span
        aria-hidden
        className={cn(
          "absolute inset-y-1 left-1 w-[calc(50%-0.25rem)] rounded-full bg-mist/[0.09] shadow-[inset_0_1px_0_rgb(255_255_255/0.08)] transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]",
          method === "phone" && "translate-x-full"
        )}
      />
      {options.map(({ value, label, Icon }) => (
        <button
          key={value}
          type="button"
          role="radio"
          aria-checked={method === value}
          onClick={() => onChange(value)}
          onKeyDown={(e) => {
            if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(e.key)) {
              e.preventDefault();
              const next = method === "email" ? "phone" : "email";
              onChange(next);
              (e.currentTarget.parentElement?.querySelector(`[data-value="${next}"]`) as HTMLElement | null)?.focus();
            }
          }}
          tabIndex={method === value ? 0 : -1}
          data-value={value}
          className={cn(
            "font-ui relative z-10 flex h-11 items-center justify-center gap-2 rounded-full text-sm transition-colors",
            method === value ? "text-mist" : "text-mist/50 hover:text-mist/80"
          )}
        >
          <Icon className="size-4" />
          {label}
        </button>
      ))}
    </div>
  );
}

/* ---------------------------------------------------------------- email + password */

function EmailForm({ id, onForgot }: { id: string; onForgot: () => void }) {
  const [show, setShow] = useState(false);
  const [formError, setFormError] = useState<string>();
  const [caps, setCaps] = useState(false);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<EmailValues>({ resolver: zodResolver(emailSchema), defaultValues: { email: "", password: "", remember: true } });

  // Checked against the users table on the server; success redirects to /dashboard or /admin.
  const submit = handleSubmit(async (values) => {
    setFormError(undefined);
    const res = await signInAction(values);
    if (res && !res.ok) setFormError(res.error);
  });

  return (
    <form onSubmit={submit} noValidate className="space-y-5">
      <div>
        <label className={labelClass} htmlFor={`${id}-email`}>Email</label>
        <div className="group relative">
          <Mail className={iconClass} />
          <input
            id={`${id}-email`}
            type="email"
            autoComplete="username"
            inputMode="email"
            placeholder="you@example.com"
            className={fieldClass}
            aria-invalid={!!errors.email}
            aria-describedby={errors.email ? `${id}-email-error` : undefined}
            {...register("email")}
          />
        </div>
        <FieldError id={`${id}-email-error`} message={errors.email?.message} />
      </div>

      <div>
        <div className="flex items-baseline justify-between">
          <label className={labelClass} htmlFor={`${id}-password`}>Password</label>
          <button type="button" onClick={onForgot} className="font-ui text-caption text-cyan/90 transition-colors hover:text-mist">
            Forgot password?
          </button>
        </div>
        <div className="group relative">
          <Lock className={iconClass} />
          <input
            id={`${id}-password`}
            type={show ? "text" : "password"}
            autoComplete="current-password"
            placeholder="••••••••"
            className={cn(fieldClass, "pr-12")}
            aria-invalid={!!errors.password}
            aria-describedby={cn(errors.password && `${id}-password-error`, caps && `${id}-caps`) || undefined}
            onKeyUp={(e) => setCaps(e.getModifierState("CapsLock"))}
            {...register("password", { onBlur: () => setCaps(false) })}
          />
          <button
            type="button"
            onClick={() => setShow((s) => !s)}
            aria-label={show ? "Hide password" : "Show password"}
            aria-pressed={show}
            className="absolute top-1/2 right-2 flex size-9 -translate-y-1/2 items-center justify-center rounded-lg text-mist/45 transition-colors hover:bg-mist/[0.06] hover:text-mist"
          >
            {show ? <EyeOff className="size-[1.05rem]" /> : <Eye className="size-[1.05rem]" />}
          </button>
        </div>
        {caps && (
          <p id={`${id}-caps`} className="text-caption mt-2 text-amber-300/90">
            Caps Lock is on.
          </p>
        )}
        <FieldError id={`${id}-password-error`} message={errors.password?.message} />
      </div>

      <label className="flex cursor-pointer items-center gap-3 text-sm text-mist/65 select-none">
        <input type="checkbox" className="peer sr-only" {...register("remember")} />
        <span
          aria-hidden
          className="flex size-5 items-center justify-center rounded-md border border-mist/25 bg-navy/40 transition-colors peer-checked:border-cyan peer-checked:bg-cyan peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-cyan [&>svg]:opacity-0 peer-checked:[&>svg]:opacity-100"
        >
          <svg viewBox="0 0 12 12" className="size-3 text-navy" fill="none">
            <path d="M2.5 6.2 5 8.5l4.5-5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </span>
        Keep me signed in on this device
      </label>

      <FieldError id={`${id}-signin-error`} message={formError} />
      <SubmitButton loading={isSubmitting} label="Sign in" loadingLabel="Signing in…" />
    </form>
  );
}

/* ---------------------------------------------------------------- phone → OTP */

function PhoneForm({ id, onSent }: { id: string; onSent: (phone: string) => void }) {
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<PhoneValues>({ resolver: zodResolver(phoneSchema), defaultValues: { phone: "" } });

  const submit = handleSubmit(async ({ phone }) => {
    await wait(900);
    const digits = phone.replace(/\D/g, "").slice(-10);
    onSent(`+91 ••••• •${digits.slice(-4)}`);
  });

  return (
    <form onSubmit={submit} noValidate className="space-y-5">
      <div>
        <label className={labelClass} htmlFor={`${id}-phone`}>Mobile number</label>
        <div className="group relative">
          <span className="font-ui pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 border-r border-mist/15 pr-3 text-sm text-mist/55">+91</span>
          <input
            id={`${id}-phone`}
            type="tel"
            autoComplete="tel-national"
            inputMode="tel"
            placeholder="98765 43210"
            className={cn(fieldClass, "pl-[4.25rem] tracking-wide")}
            aria-invalid={!!errors.phone}
            aria-describedby={cn(`${id}-phone-hint`, errors.phone && `${id}-phone-error`)}
            {...register("phone")}
          />
        </div>
        <p id={`${id}-phone-hint`} className="text-caption mt-2 text-mist/45">
          Use the number you gave the clinic. Standard SMS rates may apply.
        </p>
        <FieldError id={`${id}-phone-error`} message={errors.phone?.message} />
      </div>
      <SubmitButton loading={isSubmitting} label="Send code" loadingLabel="Sending code…" />
    </form>
  );
}

const OTP_LENGTH = 6;

function OtpForm({ id, onDone }: { id: string; onDone: () => void }) {
  const [code, setCode] = useState("");
  const [focused, setFocused] = useState(false);
  const [error, setError] = useState<string>();
  const [loading, setLoading] = useState(false);
  const [resendIn, setResendIn] = useState(30);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    input.current?.focus();
  }, []);
  useEffect(() => {
    if (resendIn <= 0) return;
    const t = setTimeout(() => setResendIn((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [resendIn]);

  const verify = async (value = code) => {
    if (value.length !== OTP_LENGTH) {
      setError(`Enter all ${OTP_LENGTH} digits.`);
      return;
    }
    setError(undefined);
    setLoading(true);
    await wait(1000);
    setLoading(false);
    onDone();
  };

  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        void verify();
      }}
      className="space-y-6"
    >
      <div>
        <label htmlFor={`${id}-otp`} className={labelClass}>Verification code</label>
        {/* One real input (works with paste and SMS autofill) drawn as six boxes. */}
        <div className="relative" onClick={() => input.current?.focus()}>
          <input
            ref={input}
            id={`${id}-otp`}
            value={code}
            onChange={(e) => {
              const next = e.target.value.replace(/\D/g, "").slice(0, OTP_LENGTH);
              setCode(next);
              setError(undefined);
              if (next.length === OTP_LENGTH) void verify(next);
            }}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={OTP_LENGTH}
            disabled={loading}
            aria-invalid={!!error}
            aria-describedby={error ? `${id}-otp-error` : undefined}
            className="absolute inset-0 z-10 w-full cursor-text bg-transparent text-transparent caret-transparent opacity-0 outline-none"
          />
          <div aria-hidden className="grid grid-cols-6 gap-2 sm:gap-2.5">
            {Array.from({ length: OTP_LENGTH }, (_, i) => {
              const active = focused && (i === code.length || (i === OTP_LENGTH - 1 && code.length === OTP_LENGTH));
              return (
                <div
                  key={i}
                  className={cn(
                    "font-display flex aspect-[4/5] items-center justify-center rounded-xl border bg-navy/40 text-2xl text-mist transition-[border-color,box-shadow]",
                    error ? "border-red-400/70" : active ? "border-cyan ring-4 ring-cyan/15" : code[i] ? "border-mist/30" : "border-mist/12"
                  )}
                >
                  {code[i] ?? (active ? <span className="h-6 w-px animate-pulse bg-cyan" /> : "")}
                </div>
              );
            })}
          </div>
        </div>
        <FieldError id={`${id}-otp-error`} message={error} />
      </div>

      <SubmitButton loading={loading} label="Verify and sign in" loadingLabel="Verifying…" />

      <p className="text-center text-sm text-mist/50" aria-live="polite">
        {resendIn > 0 ? (
          <>Resend code in <span className="tabular text-mist/75">0:{String(resendIn).padStart(2, "0")}</span></>
        ) : (
          <button
            type="button"
            onClick={() => {
              setResendIn(30);
              setCode("");
              input.current?.focus();
            }}
            className="font-ui text-cyan hover:text-mist"
          >
            Resend code
          </button>
        )}
      </p>
    </form>
  );
}

/* ---------------------------------------------------------------- reset */

function ResetForm({ id, onSent }: { id: string; onSent: (email: string) => void }) {
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<ResetValues>({ resolver: zodResolver(resetSchema), defaultValues: { email: "" } });

  // Creates a reset link in the password_resets table (shown to clinic admins on /admin).
  const submit = handleSubmit(async ({ email }) => {
    const res = await requestPasswordResetAction({ email });
    if (res.ok) onSent(email);
    else setError("email", { message: res.error });
  });

  return (
    <form onSubmit={submit} noValidate className="space-y-5">
      <div>
        <label className={labelClass} htmlFor={`${id}-reset-email`}>Email</label>
        <div className="group relative">
          <Mail className={iconClass} />
          <input
            id={`${id}-reset-email`}
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            className={fieldClass}
            aria-invalid={!!errors.email}
            aria-describedby={errors.email ? `${id}-reset-error` : undefined}
            {...register("email")}
          />
        </div>
        <FieldError id={`${id}-reset-error`} message={errors.email?.message} />
      </div>
      <SubmitButton loading={isSubmitting} label="Send reset link" loadingLabel="Sending…" />
    </form>
  );
}

/* ---------------------------------------------------------------- social sign-in */

const providers: { id: string; label: string; Icon: IconType; badge: string }[] = [
  { id: "google", label: "Google", Icon: FcGoogle, badge: "bg-white" },
  { id: "facebook", label: "Facebook", Icon: FaFacebook, badge: "bg-white text-[#1877F2]" },
  {
    id: "instagram",
    label: "Instagram",
    Icon: FaInstagram,
    badge: "text-white [background:radial-gradient(circle_at_30%_107%,#fdf497_0%,#fdf497_5%,#fd5949_45%,#d6249f_60%,#285AEB_90%)]",
  },
];

/**
 * "Continue with…" buttons. Demo only: a live version hands off to the provider's sign-in page (e.g.
 * through Firebase Auth or Supabase). Instagram has no consumer sign-in of its own — when this goes
 * live it should go through Meta (Facebook Login) or be removed.
 */
function SocialLogin({ onDone }: { onDone: () => void }) {
  const [pending, setPending] = useState<string | null>(null);

  const start = async (id: string) => {
    setPending(id);
    await wait(1000);
    setPending(null);
    onDone();
  };

  return (
    <div className="mb-7">
      <div role="group" aria-label="Sign in with another account" className="grid grid-cols-3 gap-2.5">
        {providers.map(({ id, label, Icon, badge }) => (
          <button
            key={id}
            type="button"
            onClick={() => void start(id)}
            disabled={pending !== null}
            aria-busy={pending === id}
            aria-label={`Continue with ${label}`}
            className="font-ui group/social flex h-[3.25rem] items-center justify-center gap-1.5 rounded-xl border border-mist/12 bg-mist/[0.04] px-1.5 text-[0.8125rem] sm:gap-2 sm:px-2 sm:text-sm text-mist/85 transition-[background-color,border-color,color,transform] hover:-translate-y-0.5 hover:border-mist/30 hover:bg-mist/[0.08] hover:text-mist disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:translate-y-0 aria-busy:opacity-100"
          >
            {pending === id ? (
              <LoaderCircle className="size-5 animate-spin text-cyan" />
            ) : (
              <>
                <span aria-hidden className={cn("flex size-6 shrink-0 items-center justify-center rounded-md sm:size-7 sm:rounded-lg", badge)}>
                  <Icon className="size-4 sm:size-[1.15rem]" />
                </span>
                <span className="hidden min-[380px]:inline">{label}</span>
              </>
            )}
          </button>
        ))}
      </div>
      <div className="mt-7 flex items-center gap-4 text-caption text-mist/40">
        <span className="h-px flex-1 bg-mist/10" />
        OR USE EMAIL OR MOBILE
        <span className="h-px flex-1 bg-mist/10" />
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------- submit */

function SubmitButton({ loading, label, loadingLabel }: { loading: boolean; label: string; loadingLabel: string }) {
  return (
    <Button type="submit" size="lg" className="group/submit w-full" disabled={loading} aria-busy={loading}>
      {loading ? (
        <>
          <LoaderCircle className="animate-spin" /> {loadingLabel}
        </>
      ) : (
        <>
          {label}
          <ArrowRight className="transition-transform duration-300 group-hover/submit:translate-x-1" />
        </>
      )}
    </Button>
  );
}
