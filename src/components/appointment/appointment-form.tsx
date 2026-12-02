"use client";

import { useId, useMemo, useState, useSyncExternalStore } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useForm, useWatch, type FieldPath } from "react-hook-form";
import { z } from "zod";
import { AnimatePresence, motion, MotionConfig } from "motion/react";
import {
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  Clock3,
  LoaderCircle,
  Mail,
  Phone,
  Sparkles,
  Stethoscope,
  Sun,
  Sunrise,
  User,
  UserRound,
} from "lucide-react";
import { treatments } from "@/config/content";
import { Button } from "@/components/ui/button";
import { Select, type SelectOption } from "@/components/ui/select";
import { cn } from "@/lib/utils";

/* ================================================================== data */

const schema = z.object({
  treatment: z.string().min(1, "Choose a treatment, or a general consultation."),
  doctor: z.string().min(1, "Choose a preference."),
  visit: z.enum(["first", "follow-up"]),
  date: z.string().min(1, "Pick a day."),
  time: z.string().min(1, "Pick a time."),
  fullName: z.string().trim().min(2, "Please enter your name.").max(100, "Please keep your name under 100 characters."),
  phone: z
    .string()
    .trim()
    .regex(/^[0-9+().\s-]+$/, "Use digits and common phone punctuation only.")
    .refine((v) => v.replace(/\D/g, "").length >= 10, "Enter a 10-digit mobile number."),
  email: z.union([z.literal(""), z.string().trim().email("Enter a valid email address.")]),
  message: z.string().max(1000, "Keep your message under 1,000 characters."),
});
type Values = z.infer<typeof schema>;

const STEPS: { title: string; fields: FieldPath<Values>[] }[] = [
  { title: "Treatment", fields: ["treatment", "doctor", "visit"] },
  { title: "Date & time", fields: ["date", "time"] },
  { title: "Your details", fields: ["fullName", "phone", "email", "message"] },
];

const treatmentOptions: SelectOption[] = [
  { value: "General consultation", label: "General consultation", hint: "Not sure yet? Start with a check-up and a chat.", icon: <Stethoscope className="size-4" /> },
  ...treatments.map((t) => ({ value: t.title, label: t.title, hint: t.summary, icon: <Sparkles className="size-4" /> })),
];
const doctorOptions: SelectOption[] = [
  { value: "No preference", label: "No preference", hint: "First available clinician", icon: <UserRound className="size-4" /> },
];

/** Booking window and slot length: 10-minute slots, all before 1 PM. */
const FIRST_HOUR = 9;
const LAST_HOUR = 12; // the last slot starts at 12:50
const SLOT_MINUTES = 10;

/**
 * Sample slots grouped by hour (9 AM, 10 AM, …). Replace with the clinic's live calendar when a booking
 * service is connected.
 */
const SLOT_GROUPS = Array.from({ length: LAST_HOUR - FIRST_HOUR + 1 }, (_, i) => {
  const hour = FIRST_HOUR + i;
  return {
    label: `${((hour + 11) % 12) + 1} ${hour < 12 ? "AM" : "PM"}`,
    Icon: hour < 11 ? Sunrise : Sun,
    times: Array.from({ length: 60 / SLOT_MINUTES }, (_, j) => `${String(hour).padStart(2, "0")}:${String(j * SLOT_MINUTES).padStart(2, "0")}`),
  };
});

const DAYS_AHEAD = 14;

const toKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const fromKey = (key: string) => {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, m - 1, d);
};
const formatTime = (t: string) => {
  const [h, m] = t.split(":").map(Number);
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
};
const longDate = (key: string) => fromKey(key).toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" });

/** Stable pseudo-random "already booked" slots so the demo calendar looks lived-in. */
function isTaken(date: string, time: string) {
  let h = 0;
  for (const c of date + time) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return h % 5 === 0;
}
function isPast(date: string, time: string, now: Date) {
  if (date !== toKey(now)) return false;
  const [h, m] = time.split(":").map(Number);
  return h * 60 + m <= now.getHours() * 60 + now.getMinutes() + 60; // at least an hour's notice
}

/** "Now", read once in the browser: the page is static, so the server can't know today's date. */
let browserNow: Date | undefined;
const getNow = () => (browserNow ??= new Date());
const noSubscribe = () => () => {};
const useNow = () => useSyncExternalStore(noSubscribe, getNow, () => null);

/* ================================================================== styles */

const inputClass =
  "h-14 w-full rounded-2xl border border-navy/12 bg-white pr-4 pl-11 text-[0.95rem] text-navy outline-none transition-[border-color,box-shadow] placeholder:text-navy/35 hover:border-navy/30 focus:border-[#0369a1] focus:ring-4 focus:ring-cyan/25 aria-[invalid=true]:border-red-500/70";
const labelClass = "font-ui mb-2 block text-sm text-navy/75";
const iconClass = "pointer-events-none absolute top-1/2 left-4 size-[1.05rem] -translate-y-1/2 text-navy/40";
const spring = { type: "spring", stiffness: 420, damping: 36 } as const;

function FieldError({ id, message }: { id: string; message?: string }) {
  return (
    <AnimatePresence initial={false}>
      {message && (
        <motion.p
          id={id}
          role="alert"
          initial={{ opacity: 0, height: 0, y: -4 }}
          animate={{ opacity: 1, height: "auto", y: 0 }}
          exit={{ opacity: 0, height: 0 }}
          className="text-caption overflow-hidden pt-2 text-red-700"
        >
          {message}
        </motion.p>
      )}
    </AnimatePresence>
  );
}

/* ================================================================== form */

export function AppointmentForm() {
  const id = useId();
  const [step, setStep] = useState(0);
  const [direction, setDirection] = useState(1);
  const [done, setDone] = useState(false);
  const now = useNow();
  const days = useMemo(() => {
    if (!now) return [];
    return Array.from({ length: DAYS_AHEAD }, (_, i) => {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i);
      return { key: toKey(d), weekday: i === 0 ? "Today" : i === 1 ? "Tmrw" : d.toLocaleDateString("en-IN", { weekday: "short" }), day: d.getDate(), month: d.toLocaleDateString("en-IN", { month: "short" }) };
    });
  }, [now]);

  const {
    control,
    register,
    handleSubmit,
    trigger,
    setValue,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<Values>({
    resolver: zodResolver(schema),
    mode: "onTouched",
    defaultValues: { treatment: "", doctor: "No preference", visit: "first", date: "", time: "", fullName: "", phone: "", email: "", message: "" },
  });
  const values = useWatch({ control }) as Values;

  const go = async (next: number) => {
    if (next > step && !(await trigger(STEPS[step].fields, { shouldFocus: true }))) return;
    setDirection(next > step ? 1 : -1);
    setStep(next);
  };

  const submit = handleSubmit(async () => {
    await new Promise((r) => setTimeout(r, 1200));
    setDone(true);
  });

  const slotsLeft = (date: string) =>
    now ? SLOT_GROUPS.flatMap((g) => g.times).filter((t) => !isTaken(date, t) && !isPast(date, t, now)).length : 0;

  return (
    <MotionConfig reducedMotion="user">
      <div className="grid gap-8 lg:grid-cols-12 lg:gap-10">
        {/* ---------------------------------------------------- main card */}
        <div className="min-w-0 lg:col-span-8">
          <div className="relative overflow-hidden rounded-[2rem] border border-navy/10 bg-white/70 shadow-[0_40px_90px_-60px_rgb(7_27_53/0.55)] backdrop-blur">
            {/* Scan line along the top edge — the site's motif */}
            <div aria-hidden className="h-1 w-full bg-navy/[0.06]">
              <motion.div
                className="h-full bg-gradient-to-r from-cyan to-[#0369a1] shadow-[0_0_12px_rgb(56_189_248/0.8)]"
                animate={{ width: done ? "100%" : `${((step + 1) / STEPS.length) * 100}%` }}
                transition={spring}
              />
            </div>

            <div className="p-5 sm:p-8 lg:p-10">
              {done ? (
                <Success values={values} onReset={() => { reset(); setStep(0); setDone(false); }} />
              ) : (
                <>
                  <Stepper step={step} onJump={(i) => i < step && void go(i)} />
                  <p className="font-ui text-caption mt-4 text-navy/55 sm:hidden" aria-live="polite">
                    Step {step + 1} of {STEPS.length} · <span className="text-navy">{STEPS[step].title}</span>
                  </p>

                  <form onSubmit={submit} noValidate className="mt-8 min-w-0">
                    <AnimatePresence mode="wait" custom={direction} initial={false}>
                      <motion.div
                        key={step}
                        custom={direction}
                        variants={{
                          enter: (d: number) => ({ opacity: 0, x: d * 40 }),
                          center: { opacity: 1, x: 0 },
                          exit: (d: number) => ({ opacity: 0, x: d * -40 }),
                        }}
                        initial="enter"
                        animate="center"
                        exit="exit"
                        transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
                        className="min-w-0"
                      >
                        {/* ------------------------------ step 1 */}
                        {step === 0 && (
                          <div className="grid gap-6">
                            <div>
                              <span id={`${id}-treatment-label`} className={labelClass}>What would you like to discuss?</span>
                              <Controller
                                control={control}
                                name="treatment"
                                render={({ field }) => (
                                  <Select
                                    value={field.value}
                                    onChange={field.onChange}
                                    onBlur={field.onBlur}
                                    options={treatmentOptions}
                                    placeholder="Choose a treatment"
                                    labelledBy={`${id}-treatment-label`}
                                    leading={<Sparkles className="size-4" />}
                                    invalid={!!errors.treatment}
                                    describedBy={errors.treatment ? `${id}-treatment-error` : undefined}
                                  />
                                )}
                              />
                              <FieldError id={`${id}-treatment-error`} message={errors.treatment?.message} />
                            </div>

                            <div className="grid gap-6 sm:grid-cols-2">
                              <div>
                                <span id={`${id}-doctor-label`} className={labelClass}>Preferred doctor</span>
                                <Controller
                                  control={control}
                                  name="doctor"
                                  render={({ field }) => (
                                    <Select
                                      value={field.value}
                                      onChange={field.onChange}
                                      onBlur={field.onBlur}
                                      options={doctorOptions}
                                      placeholder="Choose a preference"
                                      labelledBy={`${id}-doctor-label`}
                                      invalid={!!errors.doctor}
                                    />
                                  )}
                                />
                                <p className="text-caption mt-2 text-navy/55">More options once doctor profiles are added.</p>
                              </div>

                              <fieldset className="min-w-0">
                                <legend className={labelClass}>Visit type</legend>
                                <div className="grid h-14 grid-cols-2 rounded-2xl border border-navy/12 bg-white p-1">
                                  {(["first", "follow-up"] as const).map((v) => (
                                    <label key={v} className="relative flex cursor-pointer items-center justify-center rounded-xl text-sm">
                                      <input type="radio" value={v} className="peer absolute inset-0 m-0 size-full cursor-pointer appearance-none opacity-0 disabled:cursor-not-allowed" {...register("visit")} />
                                      {values.visit === v && (
                                        <motion.span layoutId={`${id}-visit`} transition={spring} className="absolute inset-0 rounded-xl bg-navy" />
                                      )}
                                      <span className={cn("font-ui relative z-10 transition-colors peer-focus-visible:underline", values.visit === v ? "text-mist" : "text-navy/60")}>
                                        {v === "first" ? "First visit" : "Follow-up"}
                                      </span>
                                    </label>
                                  ))}
                                </div>
                              </fieldset>
                            </div>
                          </div>
                        )}

                        {/* ------------------------------ step 2 */}
                        {step === 1 && (
                          <div className="grid min-w-0 gap-8">
                            <fieldset className="min-w-0">
                              <div className="flex items-baseline justify-between">
                                <legend className={labelClass}>Choose a day</legend>
                                {now && <span className="text-caption text-navy/50">{now.toLocaleDateString("en-IN", { month: "long", year: "numeric" })}</span>}
                              </div>
                              <div data-lenis-prevent className="-mx-1 flex snap-x gap-2.5 overflow-x-auto px-1 pt-1 pb-3 [scrollbar-width:thin]">
                                {days.length === 0
                                  ? Array.from({ length: 7 }, (_, i) => <span key={i} className="h-[5.5rem] w-[4.5rem] shrink-0 animate-pulse rounded-2xl bg-navy/[0.06]" />)
                                  : days.map((d, i) => {
                                      const selected = values.date === d.key;
                                      const left = slotsLeft(d.key);
                                      return (
                                        <motion.label
                                          key={d.key}
                                          initial={{ opacity: 0, y: 10 }}
                                          animate={{ opacity: 1, y: 0 }}
                                          transition={{ delay: i * 0.025, duration: 0.3 }}
                                          className={cn(
                                            "relative flex h-[5.5rem] w-[4.5rem] shrink-0 snap-start flex-col items-center justify-center rounded-2xl border text-navy transition-colors",
                                            left === 0 ? "cursor-not-allowed border-navy/8 opacity-40" : "cursor-pointer border-navy/12 bg-white hover:border-navy/35"
                                          )}
                                        >
                                          <input
                                            type="radio"
                                            value={d.key}
                                            disabled={left === 0}
                                            className="peer absolute inset-0 m-0 size-full cursor-pointer appearance-none opacity-0 disabled:cursor-not-allowed"
                                            {...register("date", { onChange: () => setValue("time", "") })}
                                          />
                                          {selected && <motion.span layoutId={`${id}-day`} transition={spring} className="absolute inset-0 rounded-2xl bg-navy shadow-[0_12px_24px_-12px_rgb(7_27_53/0.8)]" />}
                                          <span aria-hidden className="pointer-events-none absolute inset-0 rounded-2xl peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-navy" />
                                          <span className={cn("font-ui relative text-[0.7rem] tracking-wide uppercase", selected ? "text-cyan" : "text-navy/50")}>{d.weekday}</span>
                                          <span className={cn("font-display relative text-2xl leading-tight", selected && "text-mist")}>{d.day}</span>
                                          <span className={cn("relative text-[0.7rem]", selected ? "text-mist/60" : "text-navy/45")}>
                                            {left === 0 ? "No slots" : d.month}
                                          </span>
                                          <span className="sr-only">{`${longDate(d.key)}, ${left} times available`}</span>
                                        </motion.label>
                                      );
                                    })}
                              </div>
                              <FieldError id={`${id}-date-error`} message={errors.date?.message} />
                            </fieldset>

                            <AnimatePresence mode="wait">
                              {values.date ? (
                                <motion.fieldset
                                  className="min-w-0"
                                  key={values.date}
                                  initial={{ opacity: 0, y: 12 }}
                                  animate={{ opacity: 1, y: 0 }}
                                  exit={{ opacity: 0, y: -8 }}
                                  transition={{ duration: 0.3 }}
                                >
                                  <legend className={labelClass}>Times on {longDate(values.date)}</legend>
                                  <p className="text-caption -mt-1 mb-5 text-navy/55">10-minute slots · 9:00 AM to 1:00 PM</p>
                                  <div className="grid gap-5">
                                    {SLOT_GROUPS.map(({ label, Icon, times }) => (
                                      <div key={label}>
                                        <p className="font-ui text-caption mb-3 flex items-center gap-2 text-navy/55">
                                          <Icon className="size-4" /> {label}
                                        </p>
                                        <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
                                          {times.map((t, i) => {
                                            const off = isTaken(values.date, t) || (now ? isPast(values.date, t, now) : true);
                                            const selected = values.time === t;
                                            return (
                                              <motion.label
                                                key={t}
                                                initial={{ opacity: 0, scale: 0.92 }}
                                                animate={{ opacity: 1, scale: 1 }}
                                                transition={{ delay: i * 0.02 }}
                                                className={cn(
                                                  "relative flex h-11 items-center justify-center rounded-xl border text-sm transition-colors",
                                                  off ? "cursor-not-allowed border-dashed border-navy/10 text-navy/30 line-through" : "cursor-pointer border-navy/12 bg-white text-navy transition-transform hover:border-[#0369a1] hover:text-[#0369a1] active:scale-95"
                                                )}
                                              >
                                                <input type="radio" value={t} disabled={off} className="peer absolute inset-0 m-0 size-full cursor-pointer appearance-none opacity-0 disabled:cursor-not-allowed" {...register("time")} />
                                                {selected && <motion.span layoutId={`${id}-slot`} transition={spring} className="absolute inset-0 rounded-xl bg-cyan shadow-[0_8px_20px_-8px_rgb(56_189_248/0.9)]" />}
                                                <span aria-hidden className="pointer-events-none absolute inset-0 rounded-xl peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-navy" />
                                                <span className={cn("tabular relative", selected && "font-ui text-navy")}>{formatTime(t)}</span>
                                                {off && <span className="sr-only"> (unavailable)</span>}
                                              </motion.label>
                                            );
                                          })}
                                        </div>
                                      </div>
                                    ))}
                                  </div>
                                  <FieldError id={`${id}-time-error`} message={errors.time?.message} />
                                </motion.fieldset>
                              ) : (
                                <motion.div
                                  key="empty"
                                  initial={{ opacity: 0 }}
                                  animate={{ opacity: 1 }}
                                  exit={{ opacity: 0 }}
                                  className="flex items-center gap-3 rounded-2xl border border-dashed border-navy/15 p-5 text-sm text-navy/55"
                                >
                                  <Clock3 className="size-5 shrink-0" /> Pick a day to see the available times.
                                </motion.div>
                              )}
                            </AnimatePresence>
                          </div>
                        )}

                        {/* ------------------------------ step 3 */}
                        {step === 2 && (
                          <div className="grid gap-5 sm:grid-cols-2">
                            <div className="sm:col-span-2">
                              <label className={labelClass} htmlFor={`${id}-name`}>Full name</label>
                              <div className="relative">
                                <User className={iconClass} />
                                <input id={`${id}-name`} autoComplete="name" placeholder="Your name" className={inputClass} aria-invalid={!!errors.fullName} aria-describedby={errors.fullName ? `${id}-name-error` : undefined} {...register("fullName")} />
                              </div>
                              <FieldError id={`${id}-name-error`} message={errors.fullName?.message} />
                            </div>
                            <div>
                              <label className={labelClass} htmlFor={`${id}-phone`}>Mobile number</label>
                              <div className="relative">
                                <Phone className={iconClass} />
                                <input id={`${id}-phone`} type="tel" inputMode="tel" autoComplete="tel" placeholder="98765 43210" className={inputClass} aria-invalid={!!errors.phone} aria-describedby={errors.phone ? `${id}-phone-error` : undefined} {...register("phone")} />
                              </div>
                              <FieldError id={`${id}-phone-error`} message={errors.phone?.message} />
                            </div>
                            <div>
                              <label className={labelClass} htmlFor={`${id}-email`}>
                                Email <span className="text-navy/45">(optional)</span>
                              </label>
                              <div className="relative">
                                <Mail className={iconClass} />
                                <input id={`${id}-email`} type="email" inputMode="email" autoComplete="email" placeholder="you@example.com" className={inputClass} aria-invalid={!!errors.email} aria-describedby={errors.email ? `${id}-email-error` : undefined} {...register("email")} />
                              </div>
                              <FieldError id={`${id}-email-error`} message={errors.email?.message} />
                            </div>
                            <div className="sm:col-span-2">
                              <label className={labelClass} htmlFor={`${id}-message`}>
                                Anything we should know? <span className="text-navy/45">(optional)</span>
                              </label>
                              <textarea id={`${id}-message`} rows={4} placeholder="e.g. a tooth that's been sensitive, or a time constraint" className={cn(inputClass, "h-auto resize-y py-3.5 pl-4")} aria-invalid={!!errors.message} {...register("message")} />
                              <FieldError id={`${id}-message-error`} message={errors.message?.message} />
                            </div>
                          </div>
                        )}
                      </motion.div>
                    </AnimatePresence>

                    {/* ------------------------------ nav */}
                    <div className="mt-10 flex flex-col-reverse items-stretch justify-between gap-3 border-t border-navy/10 pt-6 sm:flex-row sm:items-center">
                      {step > 0 ? (
                        <button type="button" onClick={() => void go(step - 1)} className="font-ui inline-flex h-12 items-center justify-center gap-2 rounded-full px-5 text-sm text-navy/65 transition-colors hover:bg-navy/[0.05] hover:text-navy">
                          <ArrowLeft className="size-4" /> Back
                        </button>
                      ) : (
                        <p className="text-caption max-w-[30ch] text-navy/55">Takes about a minute. The clinic confirms every booking.</p>
                      )}
                      {step < STEPS.length - 1 ? (
                        <Button type="button" variant="inverse" size="lg" className="group" onClick={() => void go(step + 1)}>
                          Continue <ArrowRight className="transition-transform group-hover:translate-x-1" />
                        </Button>
                      ) : (
                        <Button type="submit" size="lg" className="group" disabled={isSubmitting}>
                          {isSubmitting ? (
                            <>
                              <LoaderCircle className="animate-spin" /> Booking…
                            </>
                          ) : (
                            <>
                              Request this slot <ArrowRight className="transition-transform group-hover:translate-x-1" />
                            </>
                          )}
                        </Button>
                      )}
                    </div>
                  </form>
                </>
              )}
            </div>
          </div>
        </div>

        {/* ---------------------------------------------------- summary */}
        <aside className="lg:col-span-4">
          <div className="sticky top-28 overflow-hidden rounded-[2rem] bg-navy p-6 text-mist shadow-[0_40px_80px_-40px_rgb(7_27_53/0.8)] sm:p-7">
            <div aria-hidden className="pointer-events-none absolute -top-24 -right-24 size-64 rounded-full bg-cyan/20 blur-3xl" />
            <p className="font-ui text-caption relative tracking-[0.18em] text-cyan">YOUR VISIT</p>
            <dl className="relative mt-6 grid gap-5">
              <SummaryRow Icon={Sparkles} label="Treatment" value={values.treatment} placeholder="Not chosen yet" />
              <SummaryRow Icon={UserRound} label="Doctor" value={values.doctor ? `${values.doctor} · ${values.visit === "first" ? "First visit" : "Follow-up"}` : ""} placeholder="—" />
              <SummaryRow Icon={CalendarDays} label="Date" value={values.date ? longDate(values.date) : ""} placeholder="Pick a day" />
              <SummaryRow Icon={Clock3} label="Time" value={values.time ? formatTime(values.time) : ""} placeholder="Pick a time" />
            </dl>
            <div className="relative mt-7 rounded-2xl border border-mist/10 bg-mist/[0.04] p-4">
              <p className="font-ui text-sm">Your first visit includes</p>
              <p className="text-caption mt-1.5 text-mist/60">A 3D scan of your teeth, a conversation about your options and a written plan with costs.</p>
            </div>
            <p className="text-caption relative mt-5 text-mist/45">Demo booking — nothing is sent or stored, and times shown are samples.</p>
          </div>
        </aside>
      </div>
    </MotionConfig>
  );
}

/* ================================================================== pieces */

function Stepper({ step, onJump }: { step: number; onJump: (i: number) => void }) {
  return (
    <ol className="flex items-center gap-2 sm:gap-3" aria-label="Booking steps">
      {STEPS.map((s, i) => {
        const state = i < step ? "done" : i === step ? "current" : "todo";
        return (
          <li key={s.title} className="flex flex-1 items-center gap-2 sm:gap-3 last:flex-none">
            <button
              type="button"
              onClick={() => onJump(i)}
              disabled={state !== "done"}
              aria-current={state === "current" ? "step" : undefined}
              className="flex items-center gap-2.5 disabled:cursor-default"
            >
              <span
                className={cn(
                  "font-ui relative flex size-9 shrink-0 items-center justify-center rounded-full text-sm transition-colors duration-500",
                  state === "current" && "bg-navy text-mist",
                  state === "done" && "bg-cyan text-navy",
                  state === "todo" && "border border-navy/15 text-navy/45"
                )}
              >
                {state === "done" ? (
                  <motion.svg viewBox="0 0 16 16" className="size-4" fill="none">
                    <motion.path d="M3.5 8.5l3 3 6-7" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.4 }} />
                  </motion.svg>
                ) : (
                  i + 1
                )}
                {state === "current" && <motion.span layoutId="step-ring" className="absolute -inset-1 rounded-full border border-navy/25" transition={spring} />}
              </span>
              <span className={cn("font-ui hidden text-sm whitespace-nowrap sm:inline", state === "todo" ? "text-navy/45" : "text-navy")}>{s.title}</span>
            </button>
            {i < STEPS.length - 1 && (
              <span aria-hidden className="relative h-px flex-1 bg-navy/12">
                <motion.span className="absolute inset-y-0 left-0 bg-navy" initial={false} animate={{ width: i < step ? "100%" : "0%" }} transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }} />
              </span>
            )}
          </li>
        );
      })}
    </ol>
  );
}

function SummaryRow({ Icon, label, value, placeholder }: { Icon: typeof Sparkles; label: string; value: string; placeholder: string }) {
  return (
    <div className="flex gap-3.5">
      <span className={cn("flex size-10 shrink-0 items-center justify-center rounded-xl transition-colors duration-500", value ? "bg-cyan/15 text-cyan" : "bg-mist/[0.05] text-mist/35")}>
        <Icon className="size-[1.1rem]" />
      </span>
      <div className="min-w-0">
        <dt className="text-caption text-mist/50">{label}</dt>
        <dd className="relative overflow-hidden">
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.span
              key={value || "empty"}
              initial={{ y: 14, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: -14, opacity: 0 }}
              transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
              className={cn("block truncate", value ? "font-ui text-mist" : "text-mist/35")}
            >
              {value || placeholder}
            </motion.span>
          </AnimatePresence>
        </dd>
      </div>
    </div>
  );
}

function Success({ values, onReset }: { values: Values; onReset: () => void }) {
  return (
    <motion.div role="status" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }} className="py-4 text-center sm:py-8">
      <motion.span initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: "spring", stiffness: 300, damping: 18, delay: 0.1 }} className="mx-auto flex size-20 items-center justify-center rounded-full bg-cyan/15 text-[#0369a1]">
        <svg viewBox="0 0 32 32" className="size-10" fill="none">
          <motion.path d="M8 16.5l5.5 5.5L24 11" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.6, delay: 0.35 }} />
        </svg>
      </motion.span>
      <h3 className="font-display text-display-m mt-7">Slot requested.</h3>
      <p className="mx-auto mt-3 max-w-[40ch] text-navy/65">
        {values.treatment} on {longDate(values.date)} at {formatTime(values.time)}. In the live version, the clinic would confirm by phone{values.email ? " and email" : ""}.
      </p>
      <p className="text-caption mx-auto mt-4 max-w-[44ch] rounded-xl bg-navy/[0.04] px-4 py-3 text-navy/60">
        Demo only — nothing was sent to the clinic. A live booking service is needed before patients can book online.
      </p>
      <Button type="button" variant="inverse" className="mt-7" onClick={onReset}>
        Book another slot
      </Button>
    </motion.div>
  );
}
