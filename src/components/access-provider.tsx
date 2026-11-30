"use client";

import { useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { ACCESS_EVENT, auth, FREE_BOOK_LIMIT, freeBooks, type Me } from "@/lib/access";
import { Paywall, type PaywallBook } from "./paywall";

type Access = {
  /** undefined while loading, null when signed out */
  me: Me | null | undefined;
  subscribed: boolean;
  freeUsed: string[];
  freeLeft: number;
  canRead: (book: { slug: string; isFree: boolean }) => boolean;
  /** Opens the paywall for a book; resolves to true once the reader may open it. */
  openPaywall: (book: PaywallBook, then?: () => void) => void;
  /** Subscribe without a specific book (Subscribe Now button). */
  openSubscribe: () => void;
  /**
   * Community features need an account with a profile. Returns true when the
   * reader has one; otherwise sends them to sign in / create a profile and
   * back to `next` (default: the current page) afterwards.
   */
  ensureProfile: (next?: string) => boolean;
  refresh: () => Promise<void>;
  signOut: () => Promise<void>;
};

const Ctx = createContext<Access | null>(null);

export function AccessProvider({ children }: { children: ReactNode }) {
  const [me, setMe] = useState<Me | null | undefined>(undefined);
  const [freeUsed, setFreeUsed] = useState<string[]>([]);
  const router = useRouter();
  const [paywall, setPaywall] = useState<{ book: PaywallBook; then?: () => void } | null>(null);

  const refresh = useCallback(async () => {
    setFreeUsed(freeBooks());
    try {
      setMe(await auth.me());
    } catch {
      setMe(null);
    }
  }, []);

  useEffect(() => {
    // Initial load of browser + server state (external systems).
    // eslint-disable-next-line react-hooks/set-state-in-effect
    refresh();
    const onChange = () => refresh();
    window.addEventListener(ACCESS_EVENT, onChange);
    return () => window.removeEventListener(ACCESS_EVENT, onChange);
  }, [refresh]);

  const subscribed = !!me?.subscribed;
  const value = useMemo<Access>(
    () => ({
      me,
      subscribed,
      freeUsed,
      freeLeft: Math.max(0, FREE_BOOK_LIMIT - freeUsed.length),
      canRead: (b) => b.isFree || subscribed || freeUsed.includes(b.slug),
      openPaywall: (book, then) => setPaywall({ book, then }),
      openSubscribe: () => router.push("/subscription"),
      ensureProfile: (next) => {
        const back = encodeURIComponent(next ?? window.location.pathname + window.location.search);
        if (!me) {
          router.push(`/signin?next=${back}`);
          return false;
        }
        if (!me.user.hasProfile) {
          router.push(`/profile/setup?next=${back}`);
          return false;
        }
        return true;
      },
      refresh,
      signOut: async () => {
        await auth.logout().catch(() => {});
        await refresh();
      },
    }),
    [me, subscribed, freeUsed, refresh, router],
  );

  return (
    <Ctx.Provider value={value}>
      {children}
      {paywall && (
        <Paywall
          book={paywall.book}
          onClose={() => setPaywall(null)}
          onUnlocked={() => {
            const then = paywall.then;
            setPaywall(null);
            then?.();
          }}
        />
      )}
    </Ctx.Provider>
  );
}

export function useAccess() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useAccess must be used inside <AccessProvider>");
  return v;
}
