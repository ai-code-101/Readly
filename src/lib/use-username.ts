"use client";

import { useEffect, useState } from "react";
import { profiles } from "./community";

export const USERNAME_RE = /^[a-z0-9_]{3,20}$/;

export type UsernameCheck = { state: "idle" | "checking" | "ok" | "bad"; message?: string };

/** Normalises what was typed ("@Ama_Reads" -> "ama_reads"). */
export const cleanUsername = (v: string) => v.trim().replace(/^@/, "").toLowerCase();

/** Live "is this username free?" check; `current` is the reader's own username, if any. */
export function useUsernameCheck(clean: string, current?: string | null): UsernameCheck {
  const [check, setCheck] = useState<UsernameCheck>({ state: "idle" });
  const unchanged = !!current && clean === current;
  const valid = USERNAME_RE.test(clean);

  useEffect(() => {
    if (unchanged || !valid) return;
    let live = true;
    const t = setTimeout(async () => {
      setCheck({ state: "checking" });
      try {
        const r = await profiles.available(clean);
        if (live) setCheck(r.available ? { state: "ok", message: `@${r.username} is available` } : { state: "bad", message: r.reason });
      } catch {
        if (live) setCheck({ state: "idle" });
      }
    }, 400);
    return () => {
      live = false;
      clearTimeout(t);
    };
  }, [clean, unchanged, valid]);

  if (unchanged || !clean) return { state: "idle" };
  if (!valid) return { state: "bad", message: "3–20 characters: letters, numbers and _" };
  return check;
}
