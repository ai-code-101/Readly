"use client";

import Link from "next/link";
import { useState } from "react";
import { accountLabel } from "@/lib/access";
import { Avatar } from "./avatar";
import { useAccess } from "./access-provider";

/** Header account control: sign in for visitors; avatar menu for signed-in readers. */
export function AccountButton() {
  const access = useAccess();
  const [open, setOpen] = useState(false);
  const me = access.me;

  if (!me) {
    return (
      <div className="flex items-center gap-3">
        <Link href="/signin" className="text-sm font-semibold text-forest-800 hover:underline">Sign in</Link>
        <Link href="/library" className="btn-primary px-5 py-2.5">My Library</Link>
      </div>
    );
  }
  const close = () => setOpen(false);
  return (
    <div className="relative">
      <button onClick={() => setOpen(!open)} className="flex items-center gap-2 rounded-full border border-cream-300 bg-white py-1 pl-1 pr-4 text-sm" aria-expanded={open}>
        <Avatar person={me.user} size="xs" />
        <span className="max-w-36 truncate font-semibold text-forest-900">{accountLabel(me.user)}</span>
      </button>
      {open && (
        <div className="absolute right-0 top-12 z-40 w-64 rounded-2xl border border-cream-200 bg-white p-4 text-sm shadow-xl">
          <p className="font-bold text-forest-800">{access.subscribed ? "Readly Premium" : "No active subscription"}</p>
          {me.subscription && (
            <p className="text-xs text-muted">Active until {new Date(me.subscription.endsAt).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })}</p>
          )}
          <Link href={me.user.hasProfile ? "/profile" : "/profile/setup?next=/profile"} onClick={close} className="mt-3 block rounded-lg px-2 py-1.5 hover:bg-cream-100">
            {me.user.hasProfile ? "Your profile" : "Create your profile"}
          </Link>
          <Link href="/community" onClick={close} className="block rounded-lg px-2 py-1.5 hover:bg-cream-100">Community</Link>
          <Link href="/library" onClick={close} className="block rounded-lg px-2 py-1.5 hover:bg-cream-100">My Library</Link>
          <Link href="/subscription/manage" onClick={close} className="block rounded-lg px-2 py-1.5 hover:bg-cream-100">Manage subscription</Link>
          <button onClick={() => { close(); access.signOut(); }} className="block w-full rounded-lg px-2 py-1.5 text-left text-red-700 hover:bg-red-50">
            Sign out
          </button>
        </div>
      )}
    </div>
  );
}

/** Compact account entry for the mobile header: avatar, or a person icon to sign in. */
export function MobileAccount() {
  const access = useAccess();
  const me = access.me;
  if (me === undefined) return <span className="h-9 w-9" />;
  return (
    <Link
      href={me ? (me.user.hasProfile ? "/profile" : "/profile/setup?next=/profile") : "/signin"}
      aria-label={me ? "Your profile" : "Sign in"}
      className="grid h-10 w-10 place-items-center rounded-full border border-cream-300 bg-white text-forest-800"
    >
      {me ? (
        <Avatar person={me.user} size="xs" />
      ) : (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
          <circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" />
        </svg>
      )}
    </Link>
  );
}
