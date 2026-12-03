"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { cn } from "@/lib/utils";

export function CopyButton({ value, label = "Copy link", className }: { value: string; label?: string; className?: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        await navigator.clipboard.writeText(value);
        setCopied(true);
        setTimeout(() => setCopied(false), 1800);
      }}
      className={cn(
        "font-ui inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full border border-mist/15 px-3 text-xs text-mist/75 transition-colors hover:border-cyan/50 hover:text-cyan",
        className
      )}
    >
      {copied ? <Check className="size-3.5 text-cyan" aria-hidden /> : <Copy className="size-3.5" aria-hidden />}
      <span aria-live="polite">{copied ? "Copied" : label}</span>
    </button>
  );
}
