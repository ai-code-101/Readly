"use client";

import { useEffect, useRef, useState } from "react";
import { auth, notifyAccessChanged, type Me } from "@/lib/access";

type GoogleId = {
  accounts: {
    id: {
      initialize(o: { client_id: string; callback: (r: { credential: string }) => void; ux_mode?: "popup" }): void;
      renderButton(el: HTMLElement, o: Record<string, unknown>): void;
    };
  };
};

declare global {
  interface Window {
    google?: GoogleId;
  }
}

const SCRIPT = "https://accounts.google.com/gsi/client";

function loadScript(): Promise<GoogleId> {
  return new Promise((resolve, reject) => {
    if (window.google?.accounts) return resolve(window.google);
    let s = document.querySelector<HTMLScriptElement>(`script[src="${SCRIPT}"]`);
    if (!s) {
      s = document.createElement("script");
      s.src = SCRIPT;
      s.async = true;
      document.head.appendChild(s);
    }
    s.addEventListener("load", () => (window.google ? resolve(window.google) : reject(new Error("Google sign-in unavailable"))));
    s.addEventListener("error", () => reject(new Error("Could not load Google sign-in. Check your connection.")));
  });
}

/** The official "Sign in with Google" button; calls onSignedIn with the Readly account. */
export function GoogleSignIn({ onSignedIn }: { onSignedIn: (me: Me) => void }) {
  const box = useRef<HTMLDivElement>(null);
  const done = useRef(onSignedIn);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    done.current = onSignedIn;
  }, [onSignedIn]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const { googleClientId } = await auth.config();
        if (!googleClientId) throw new Error("Google sign-in isn't set up yet. Please try again later.");
        const google = await loadScript();
        if (cancelled || !box.current) return;
        google.accounts.id.initialize({
          client_id: googleClientId,
          ux_mode: "popup",
          callback: async ({ credential }) => {
            setBusy(true);
            setError(null);
            try {
              const me = await auth.google(credential);
              notifyAccessChanged();
              done.current(me);
            } catch (e) {
              setError((e as Error).message);
            } finally {
              setBusy(false);
            }
          },
        });
        google.accounts.id.renderButton(box.current, {
          theme: "outline", size: "large", shape: "pill", text: "continue_with", width: 300,
        });
      } catch (e) {
        if (!cancelled) setError((e as Error).message);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="flex flex-col items-center gap-3">
      <div ref={box} className="min-h-11" aria-busy={busy} />
      {busy && <p className="text-sm text-muted">Signing you in…</p>}
      {error && <p role="alert" className="max-w-xs rounded-xl bg-red-50 px-3 py-2 text-center text-sm text-red-700">{error}</p>}
    </div>
  );
}
