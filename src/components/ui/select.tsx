"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Check, ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

export type SelectOption = { value: string; label: string; hint?: string; icon?: ReactNode };

type SelectProps = {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  onBlur?: () => void;
  options: SelectOption[];
  placeholder: string;
  invalid?: boolean;
  describedBy?: string;
  /** The visible label's id — the trigger is named by it. */
  labelledBy?: string;
  leading?: ReactNode;
};

/**
 * Custom dropdown for the light (Mist) chapter, following the ARIA "select-only combobox" pattern:
 * the trigger is a combobox that owns a listbox. Arrow keys / Home / End move, Enter or Space picks,
 * Escape and Tab close, and typing a letter jumps to the first matching option.
 */
export function Select({ id, value, onChange, onBlur, options, placeholder, invalid, describedBy, labelledBy, leading }: SelectProps) {
  const auto = useId();
  const triggerId = id ?? `${auto}-trigger`;
  const listId = `${auto}-list`;
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const root = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const typed = useRef({ text: "", at: 0 });

  const selectedIndex = options.findIndex((o) => o.value === value);
  const selected = options[selectedIndex];

  // Close on outside click.
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) {
        setOpen(false);
        onBlur?.();
      }
    };
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, [open, onBlur]);

  // Keep the active option in view.
  useEffect(() => {
    if (!open) return;
    list.current?.querySelector<HTMLElement>(`[data-index="${active}"]`)?.scrollIntoView({ block: "nearest" });
  }, [active, open]);

  const openAt = (index: number) => {
    setActive(Math.max(0, index));
    setOpen(true);
  };
  const choose = (index: number) => {
    const option = options[index];
    if (!option) return;
    onChange(option.value);
    setOpen(false);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLButtonElement>) => {
    const last = options.length - 1;
    switch (e.key) {
      case "ArrowDown":
        e.preventDefault();
        if (!open) openAt(selectedIndex);
        else setActive((i) => Math.min(last, i + 1));
        return;
      case "ArrowUp":
        e.preventDefault();
        if (!open) openAt(selectedIndex);
        else setActive((i) => Math.max(0, i - 1));
        return;
      case "Home":
        if (open) {
          e.preventDefault();
          setActive(0);
        }
        return;
      case "End":
        if (open) {
          e.preventDefault();
          setActive(last);
        }
        return;
      case "Enter":
      case " ":
        e.preventDefault();
        if (open) choose(active);
        else openAt(selectedIndex);
        return;
      case "Escape":
        if (open) {
          e.preventDefault();
          setOpen(false);
        }
        return;
      case "Tab":
        if (open) choose(active);
        return;
    }
    // Type-ahead.
    if (e.key.length === 1 && /\S/.test(e.key)) {
      const now = Date.now();
      typed.current.text = (now - typed.current.at < 600 ? typed.current.text : "") + e.key.toLowerCase();
      typed.current.at = now;
      const match = options.findIndex((o) => o.label.toLowerCase().startsWith(typed.current.text));
      if (match >= 0) {
        if (open) setActive(match);
        else onChange(options[match].value);
      }
    }
  };

  return (
    <div ref={root} className="relative">
      <button
        id={triggerId}
        type="button"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        aria-activedescendant={open ? `${listId}-${active}` : undefined}
        aria-labelledby={labelledBy ? `${labelledBy} ${triggerId}` : undefined}
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy}
        onClick={() => (open ? setOpen(false) : openAt(selectedIndex))}
        onKeyDown={onKeyDown}
        onBlur={(e) => {
          if (!root.current?.contains(e.relatedTarget as Node)) {
            setOpen(false);
            onBlur?.();
          }
        }}
        className={cn(
          "group flex h-14 w-full items-center gap-3 rounded-2xl border bg-white px-4 text-left text-[0.95rem] text-navy shadow-[0_1px_0_rgb(7_27_53/0.04)] transition-[border-color,box-shadow] outline-none",
          "hover:border-navy/30 focus-visible:border-[#0369a1] focus-visible:ring-4 focus-visible:ring-cyan/25",
          open ? "border-[#0369a1] ring-4 ring-cyan/25" : invalid ? "border-red-500/70" : "border-navy/12"
        )}
      >
        {(selected?.icon ?? leading) && <span className="flex shrink-0 text-navy/45">{selected?.icon ?? leading}</span>}
        <span className={cn("min-w-0 flex-1 truncate", !selected && "text-navy/40")}>{selected?.label ?? placeholder}</span>
        <ChevronDown className={cn("size-4 shrink-0 text-navy/45 transition-transform duration-300", open && "rotate-180 text-navy")} />
      </button>

      <AnimatePresence>
        {open && (
          <motion.ul
            ref={list}
            id={listId}
            role="listbox"
            aria-labelledby={labelledBy}
            tabIndex={-1}
            initial={{ opacity: 0, y: -6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4, scale: 0.98, transition: { duration: 0.15 } }}
            transition={{ type: "spring", stiffness: 520, damping: 34 }}
            style={{ transformOrigin: "top center" }}
            data-lenis-prevent
            className="absolute inset-x-0 top-[calc(100%+0.5rem)] z-30 max-h-72 overflow-y-auto overscroll-contain rounded-2xl border border-navy/10 bg-white p-1.5 shadow-[0_24px_60px_-20px_rgb(7_27_53/0.35)]"
          >
            {options.map((option, index) => {
              const isSelected = option.value === value;
              return (
                <li
                  key={option.value}
                  id={`${listId}-${index}`}
                  data-index={index}
                  role="option"
                  aria-selected={isSelected}
                  onPointerMove={() => setActive(index)}
                  onPointerDown={(e) => e.preventDefault()}
                  onClick={() => choose(index)}
                  className={cn(
                    "relative flex cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-navy transition-colors",
                    index === active && "bg-[#e6f4fd]"
                  )}
                >
                  {option.icon && <span className="flex shrink-0 text-[#0369a1]">{option.icon}</span>}
                  <span className="min-w-0 flex-1">
                    <span className={cn("block", isSelected && "font-ui")}>{option.label}</span>
                    {option.hint && <span className="text-caption block text-navy/55">{option.hint}</span>}
                  </span>
                  {isSelected && <Check className="size-4 shrink-0 text-[#0369a1]" />}
                </li>
              );
            })}
          </motion.ul>
        )}
      </AnimatePresence>
    </div>
  );
}
