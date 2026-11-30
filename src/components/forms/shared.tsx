"use client";

import { useEffect, useRef } from "react";

export const inputClass =
  "mt-1.5 w-full rounded-md border border-line bg-surface px-3 py-2.5 text-[15px] text-ink placeholder:text-muted/70";

export const labelClass = "block text-sm font-medium";

export const primaryButton =
  "rounded-full bg-ink px-5 py-3 text-sm font-medium text-paper hover:opacity-85 disabled:cursor-not-allowed disabled:opacity-50";

export type LeadPayload = {
  kind: "project" | "contact";
  name: string;
  email: string;
  company?: string;
  message: string;
  transcript?: string;
  website: string;
  startedAt: number;
};

export type LeadResult = "ok" | "invalid" | "error";

export const isEmail = (value: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value.trim());

export async function sendLead(payload: LeadPayload): Promise<LeadResult> {
  try {
    const response = await fetch("/api/contact", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (response.ok) return "ok";
    return response.status === 400 ? "invalid" : "error";
  } catch {
    return "error";
  }
}

/** When the form appeared on screen. Bots submit instantly, people do not. */
export function useStartedAt() {
  const startedAt = useRef(0);
  useEffect(() => {
    startedAt.current = Date.now();
  }, []);
  return startedAt;
}

/** A field people never see. A filled value marks the sender as a bot. */
export function Honeypot({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  return (
    <div aria-hidden className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
      <label>
        Website
        <input
          type="text"
          name="website"
          tabIndex={-1}
          autoComplete="off"
          value={value}
          onChange={(event) => onChange(event.target.value)}
        />
      </label>
    </div>
  );
}
