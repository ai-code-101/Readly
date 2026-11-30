"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { useAccess } from "@/components/access-provider";
import { NOTIFICATIONS_EVENT, notifications } from "@/lib/community";

/** Bell with the number of unread community notifications (readers with a profile). */
export function NotificationBell() {
  const access = useAccess();
  const pathname = usePathname();
  const [unread, setUnread] = useState(0);
  const active = !!access.me?.user.hasProfile;

  useEffect(() => {
    if (!active) return;
    let live = true;
    const load = () => notifications.unread().then((r) => live && setUnread(r.unread)).catch(() => {});
    load();
    const t = setInterval(load, 60_000);
    const onFocus = () => document.visibilityState === "visible" && load();
    document.addEventListener("visibilitychange", onFocus);
    window.addEventListener(NOTIFICATIONS_EVENT, load);
    return () => {
      live = false;
      clearInterval(t);
      document.removeEventListener("visibilitychange", onFocus);
      window.removeEventListener(NOTIFICATIONS_EVENT, load);
    };
  }, [active, pathname]);

  if (!active) return null;
  const shown = pathname === "/notifications" ? 0 : unread;
  return (
    <Link
      href="/notifications"
      aria-label={shown ? `Notifications, ${shown} unread` : "Notifications"}
      className="relative grid h-10 w-10 shrink-0 place-items-center rounded-full border border-cream-300 bg-white text-forest-800"
    >
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a1.9 1.9 0 0 0 3.4 0" />
      </svg>
      {shown > 0 && (
        <span className="absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-red-600 px-1 text-[10px] font-bold text-white">
          {shown > 99 ? "99+" : shown}
        </span>
      )}
    </Link>
  );
}
