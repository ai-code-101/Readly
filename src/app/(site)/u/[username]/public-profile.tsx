"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Avatar } from "@/components/avatar";
import { useAccess } from "@/components/access-provider";
import { Feed } from "@/components/community/feed";
import { profiles, type PublicProfile } from "@/lib/community";

export function PublicProfileView({ username }: { username: string }) {
  const access = useAccess();
  const [profile, setProfile] = useState<PublicProfile | null | "missing">(null);

  useEffect(() => {
    let live = true;
    profiles.get(username).then((p) => live && setProfile(p)).catch(() => live && setProfile("missing"));
    return () => {
      live = false;
    };
  }, [username]);

  if (profile === "missing") {
    return (
      <main className="mx-auto max-w-md px-4 py-16 text-center">
        <p className="font-display text-3xl text-forest-800">No reader called @{username}</p>
        <Link href="/community" className="btn-primary mt-6">Back to Community</Link>
      </main>
    );
  }
  const mine = profile && access.me?.user.username === profile.username;

  return (
    <main className="mx-auto w-full max-w-2xl px-4 pb-16 pt-8">
      {!profile ? (
        <div className="h-40 animate-pulse rounded-3xl bg-cream-200" />
      ) : (
        <section className="flex flex-col items-center gap-3 rounded-3xl border border-cream-200 bg-white p-6 text-center sm:flex-row sm:text-left">
          <Avatar person={profile} size="lg" />
          <div className="flex-1">
            <h1 className="font-display text-3xl text-forest-800">{profile.displayName || `@${profile.username}`}</h1>
            <p className="text-sm text-muted">@{profile.username} · joined {new Date(profile.joinedAt).toLocaleDateString("en-GB", { month: "long", year: "numeric" })}</p>
            {profile.bio && <p className="mt-2 text-[15px] text-ink">{profile.bio}</p>}
            {profile.stats && (
              <dl className="mt-3 flex justify-center gap-5 text-sm sm:justify-start">
                {[["Posts", profile.stats.posts], ["Comments", profile.stats.comments], ["Likes", profile.stats.likesReceived]].map(([k, v]) => (
                  <div key={k} className="flex items-baseline gap-1.5">
                    <dd className="font-bold text-forest-800">{Number(v).toLocaleString()}</dd>
                    <dt className="text-muted">{k}</dt>
                  </div>
                ))}
              </dl>
            )}
          </div>
          {mine && <Link href="/profile" className="btn-outline px-5 py-2">Edit profile</Link>}
        </section>
      )}
      <h2 className="mb-3 mt-8 text-sm font-bold uppercase tracking-wider text-forest-800">Posts</h2>
      <Feed user={username} compose={false} empty={mine ? "You haven't posted yet." : "No posts yet."} />
    </main>
  );
}
