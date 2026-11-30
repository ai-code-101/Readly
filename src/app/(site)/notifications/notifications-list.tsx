"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Avatar } from "@/components/avatar";
import { useAccess } from "@/components/access-provider";
import { NOTIFICATIONS_EVENT, notifications, timeAgo, type Notification } from "@/lib/community";

const VERB: Record<Notification["kind"], string> = {
  like_post: "liked your post",
  like_comment: "liked your comment",
  comment: "commented on your post",
  reply: "replied in a discussion you joined",
  mention: "mentioned you",
};

const ICON: Record<Notification["kind"], string> = { like_post: "❤️", like_comment: "❤️", comment: "💬", reply: "💬", mention: "@" };

export function NotificationsList() {
  const router = useRouter();
  const access = useAccess();
  const me = access.me;
  const [items, setItems] = useState<Notification[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [now] = useState(() => Date.now());

  useEffect(() => {
    if (me === null) router.replace("/signin?next=/notifications");
    if (me && !me.user.hasProfile) router.replace("/profile/setup?next=/notifications");
  }, [me, router]);

  useEffect(() => {
    if (!me?.user.hasProfile) return;
    let live = true;
    notifications
      .list()
      .then(async (r) => {
        if (!live) return;
        setItems(r.items);
        if (r.unread > 0) {
          await notifications.markRead().catch(() => {});
          window.dispatchEvent(new Event(NOTIFICATIONS_EVENT));
        }
      })
      .catch((e) => live && setError((e as Error).message));
    return () => {
      live = false;
    };
  }, [me]);

  return (
    <main className="mx-auto w-full max-w-2xl px-4 pb-16 pt-8">
      <h1 className="font-display text-4xl text-forest-800">Notifications</h1>
      <p className="mt-1 text-sm text-muted">Likes, comments, replies and mentions from the community.</p>

      {error && <p role="alert" className="mt-6 rounded-2xl bg-red-50 p-4 text-sm text-red-700">{error}</p>}
      {!items && !error && <div className="mt-6 h-48 animate-pulse rounded-3xl bg-cream-200" />}
      {items?.length === 0 && (
        <div className="mt-6 rounded-3xl border border-cream-200 bg-white p-10 text-center">
          <p className="text-3xl" aria-hidden>🔔</p>
          <p className="mt-2 font-bold text-forest-800">Nothing yet</p>
          <p className="mt-1 text-sm text-muted">When readers like or reply to your posts, you&apos;ll see it here.</p>
          <Link href="/community" className="btn-primary mt-5">Go to Community</Link>
        </div>
      )}
      {items && items.length > 0 && (
        <ul className="mt-6 divide-y divide-cream-200 overflow-hidden rounded-3xl border border-cream-200 bg-white">
          {items.map((n) => (
            <li key={n.id}>
              <Link href={`/community/post/${n.postId}`} className={`flex gap-3 px-4 py-3.5 hover:bg-cream-50 ${n.readAt ? "" : "bg-forest-50/60"}`}>
                <div className="relative">
                  <Avatar person={n.actor} />
                  <span className="absolute -bottom-1 -right-1 grid h-5 w-5 place-items-center rounded-full bg-white text-[10px] shadow" aria-hidden>{ICON[n.kind]}</span>
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm">
                    <span className="font-bold text-forest-900">{n.actor.displayName || `@${n.actor.username}`}</span>{" "}
                    <span className="text-ink">{VERB[n.kind]}</span>
                    <span className="text-muted"> · {timeAgo(n.createdAt, now)}</span>
                  </p>
                  {n.snippet && <p className="mt-0.5 line-clamp-2 text-sm text-muted">“{n.snippet}”</p>}
                </div>
                {!n.readAt && <span className="mt-2 h-2 w-2 shrink-0 rounded-full bg-forest-600" aria-label="New" />}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
