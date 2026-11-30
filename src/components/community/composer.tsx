"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { Avatar } from "@/components/avatar";
import { useAccess } from "@/components/access-provider";
import { community, type Post } from "@/lib/community";

const MAX = 5000;

/**
 * New post box. Visitors without a profile see an invitation instead; the
 * community is optional and only asks for an account when someone joins in.
 */
export function Composer({
  book,
  onPosted,
  editing,
  onCancel,
  placeholder,
}: {
  book?: { slug: string; title: string };
  onPosted: (p: Post) => void;
  editing?: Post;
  onCancel?: () => void;
  placeholder?: string;
}) {
  const access = useAccess();
  const [body, setBody] = useState(editing?.body ?? "");
  const [spoiler, setSpoiler] = useState(editing?.spoiler ?? false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const me = access.me;

  if (me === undefined) return <div className="h-28 animate-pulse rounded-3xl bg-cream-200" />;
  if (!me || !me.user.hasProfile) {
    return (
      <div className="flex flex-col items-center gap-3 rounded-3xl border-2 border-dashed border-cream-300 bg-white/60 p-6 text-center sm:flex-row sm:text-left">
        <span className="text-3xl" aria-hidden>💬</span>
        <div className="flex-1">
          <p className="font-bold text-forest-800">{book ? `Discuss ${book.title}` : "Join the conversation"}</p>
          <p className="text-sm text-muted">{me ? "Create your profile to post and comment." : "Sign in to post, comment and like. It's free and optional."}</p>
        </div>
        <button onClick={() => access.ensureProfile()} className="btn-primary px-6 py-2.5">{me ? "Create profile" : "Sign in"}</button>
      </div>
    );
  }
  if (me.user.suspendedAt) {
    return <p className="rounded-3xl bg-red-50 p-4 text-center text-sm text-red-700">Your account can&apos;t post in the community right now.</p>;
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!body.trim()) return;
    setBusy(true);
    setError(null);
    try {
      const p = editing
        ? await community.updatePost(editing.id, { body, spoiler })
        : await community.createPost({ body, spoiler, bookSlug: book?.slug });
      setBody("");
      setSpoiler(false);
      onPosted(p);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="rounded-3xl border border-cream-200 bg-white p-4">
      <div className="flex gap-3">
        <Link href={`/u/${me.user.username}`} className="shrink-0"><Avatar person={me.user} /></Link>
        <textarea
          value={body}
          onChange={(e) => setBody(e.target.value)}
          maxLength={MAX}
          rows={editing ? 5 : 3}
          placeholder={placeholder ?? (book ? `What did you think of ${book.title}?` : "Share a thought, a recommendation or a question…")}
          className="min-h-20 flex-1 resize-y bg-transparent text-[15px] outline-none placeholder:text-muted/70"
          aria-label="Post"
        />
      </div>
      {error && <p role="alert" className="mt-2 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
      <div className="mt-3 flex items-center justify-between gap-3 border-t border-cream-200 pt-3">
        <label className="flex cursor-pointer items-center gap-2 text-sm text-muted">
          <input type="checkbox" checked={spoiler} onChange={(e) => setSpoiler(e.target.checked)} className="h-4 w-4 accent-forest-700" />
          Contains spoilers
        </label>
        <div className="flex items-center gap-2">
          {body.length > MAX - 300 && <span className="text-xs text-muted">{MAX - body.length}</span>}
          {onCancel && <button type="button" onClick={onCancel} className="btn-outline px-4 py-2">Cancel</button>}
          <button disabled={busy || !body.trim()} className="btn-primary px-6 py-2">{busy ? "Posting…" : editing ? "Save" : "Post"}</button>
        </div>
      </div>
    </form>
  );
}
