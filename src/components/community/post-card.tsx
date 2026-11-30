"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { RichText } from "./rich-text";
import { Avatar } from "@/components/avatar";
import { useAccess } from "@/components/access-provider";
import { community, timeAgo, type Author, type Post } from "@/lib/community";

/** One post in the feed or on a book page (Figma-style card). */
export function PostCard({
  post,
  now,
  linkToPost = true,
  onDeleted,
  onEdit,
}: {
  post: Post;
  now: number;
  linkToPost?: boolean;
  onDeleted?: () => void;
  onEdit?: () => void;
}) {
  const router = useRouter();
  const [revealed, setRevealed] = useState(false);
  const hidden = post.spoiler && !revealed && !post.mine;
  const body = (
    <p className={`whitespace-pre-wrap break-words text-[15px] leading-relaxed text-ink ${hidden ? "select-none blur-sm" : ""}`}>
      {hidden ? post.body : <RichText text={post.body} />}
    </p>
  );

  return (
    <article className="rounded-3xl border border-cream-200 bg-white p-4 sm:p-5">
      <header className="flex items-start gap-3">
        <AuthorLink author={post.author} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm">
            <Link href={`/u/${post.author.username}`} className="font-bold text-forest-900 hover:underline">{post.author.displayName || `@${post.author.username}`}</Link>
            <span className="text-muted"> @{post.author.username} · {timeAgo(post.createdAt, now)}{post.editedAt ? " · edited" : ""}</span>
          </p>
          {post.book && (
            <Link href={`/books/${post.book.slug}`} className="mt-0.5 inline-flex max-w-full items-center gap-1.5 text-xs font-semibold text-forest-700 hover:underline">
              📖 <span className="truncate">{post.book.title}</span>
            </Link>
          )}
        </div>
        <PostMenu post={post} onDeleted={onDeleted} onEdit={onEdit} />
      </header>

      <div className="relative mt-3">
        {post.spoiler && post.mine && <span className="mb-1.5 inline-block rounded-full bg-gold/20 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-forest-900">⚠ Spoiler</span>}
        {linkToPost && !hidden ? (
          // Whole text opens the post; links and @mentions inside keep working.
          <div role="link" tabIndex={0} className="cursor-pointer" onClick={() => router.push(`/community/post/${post.id}`)}
            onKeyDown={(e) => e.key === "Enter" && router.push(`/community/post/${post.id}`)}>
            {body}
          </div>
        ) : body}
        {hidden && (
          <button onClick={() => setRevealed(true)} className="absolute inset-0 grid place-items-center">
            <span className="rounded-full bg-forest-900 px-4 py-1.5 text-xs font-semibold text-white shadow">⚠ Spoiler · tap to show</span>
          </button>
        )}
      </div>

      <footer className="mt-4 flex items-center gap-5 text-sm text-muted">
        <LikeButton target="posts" id={post.id} liked={post.likedByMe} count={post.likeCount} />
        <Link href={`/community/post/${post.id}`} className="flex items-center gap-1.5 hover:text-forest-800">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" aria-hidden><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z" /></svg>
          {post.commentCount}<span className="sr-only"> comments</span>
        </Link>
        <ShareButton post={post} />
      </footer>
    </article>
  );
}

export function AuthorLink({ author, size = "sm" }: { author: Author; size?: "xs" | "sm" }) {
  return (
    <Link href={`/u/${author.username}`} aria-label={`@${author.username}`}>
      <Avatar person={author} size={size} />
    </Link>
  );
}

/** Native share sheet on phones; copies the link elsewhere. */
function ShareButton({ post }: { post: Post }) {
  const [copied, setCopied] = useState(false);
  async function share() {
    const url = `${window.location.origin}/community/post/${post.id}`;
    const title = post.book ? `About ${post.book.title} on Readly` : "A post on Readly";
    if (navigator.share) {
      try {
        await navigator.share({ title, text: post.spoiler ? "Spoiler warning!" : post.body.slice(0, 120), url });
      } catch {}
      return;
    }
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {}
  }
  return (
    <button onClick={share} className="ml-auto flex items-center gap-1.5 hover:text-forest-800" aria-label="Share post">
      <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="M12 3v13M7 8l5-5 5 5M5 14v5a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-5" />
      </svg>
      <span className="text-xs">{copied ? "Link copied" : "Share"}</span>
    </button>
  );
}

/** Heart toggle; asks visitors to sign in / create a profile first. */
export function LikeButton({ target, id, liked: initialLiked, count: initialCount }: { target: "posts" | "comments"; id: string; liked: boolean; count: number }) {
  const access = useAccess();
  const [liked, setLiked] = useState(initialLiked);
  const [count, setCount] = useState(initialCount);
  const [busy, setBusy] = useState(false);

  async function toggle() {
    if (!access.ensureProfile()) return;
    const on = !liked;
    setLiked(on);
    setCount((c) => c + (on ? 1 : -1));
    setBusy(true);
    try {
      const r = await community.like(target, id, on);
      setCount(r.likeCount);
    } catch {
      setLiked(!on);
      setCount((c) => c + (on ? -1 : 1));
    } finally {
      setBusy(false);
    }
  }

  return (
    <button onClick={toggle} disabled={busy} aria-pressed={liked} className={`flex items-center gap-1.5 ${liked ? "text-red-600" : "hover:text-forest-800"}`}>
      <svg width="18" height="18" viewBox="0 0 24 24" fill={liked ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" aria-hidden>
        <path d="M12 20s-7-4.4-9.2-8.6C1.2 8.3 3 4.5 6.6 4.5c2 0 3.4 1.1 4.4 2.6 1-1.5 2.4-2.6 4.4-2.6 3.6 0 5.4 3.8 3.8 6.9C19 15.6 12 20 12 20z" />
      </svg>
      {count}<span className="sr-only"> likes</span>
    </button>
  );
}

/** "…" menu: edit/delete for your own posts, report for others'. */
function PostMenu({ post, onDeleted, onEdit }: { post: Post; onDeleted?: () => void; onEdit?: () => void }) {
  const access = useAccess();
  const [open, setOpen] = useState(false);
  const [reporting, setReporting] = useState(false);

  async function remove() {
    setOpen(false);
    if (!confirm("Delete this post?")) return;
    try {
      await community.deletePost(post.id);
      onDeleted?.();
    } catch (e) {
      alert((e as Error).message);
    }
  }

  return (
    <div className="relative">
      <button onClick={() => setOpen(!open)} className="grid h-8 w-8 place-items-center rounded-full text-muted hover:bg-cream-100" aria-label="Post options" aria-expanded={open}>
        ⋯
      </button>
      {open && (
        <div className="absolute right-0 top-9 z-20 w-40 rounded-2xl border border-cream-200 bg-white p-1.5 text-sm shadow-xl">
          {post.mine ? (
            <>
              {onEdit && <button onClick={() => { setOpen(false); onEdit(); }} className="block w-full rounded-lg px-3 py-2 text-left hover:bg-cream-100">Edit</button>}
              <button onClick={remove} className="block w-full rounded-lg px-3 py-2 text-left text-red-700 hover:bg-red-50">Delete</button>
            </>
          ) : (
            <button
              onClick={() => { setOpen(false); if (access.ensureProfile()) setReporting(true); }}
              className="block w-full rounded-lg px-3 py-2 text-left hover:bg-cream-100"
            >
              Report post
            </button>
          )}
        </div>
      )}
      {reporting && <ReportDialog targetType="post" targetId={post.id} onClose={() => setReporting(false)} />}
    </div>
  );
}

const REASONS = ["Spam", "Spoiler without warning", "Harassment or hate", "Inappropriate content", "Other"];

export function ReportDialog({ targetType, targetId, onClose }: { targetType: "post" | "comment"; targetId: string; onClose: () => void }) {
  const [reason, setReason] = useState(REASONS[0]);
  const [state, setState] = useState<"idle" | "busy" | "done" | string>("idle");

  async function send() {
    setState("busy");
    try {
      await community.report(targetType, targetId, reason);
      setState("done");
    } catch (e) {
      setState((e as Error).message);
    }
  }

  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center sm:items-center" role="dialog" aria-modal="true" aria-label="Report">
      <button className="absolute inset-0 bg-forest-950/50" onClick={onClose} aria-label="Close" />
      <div className="relative w-full max-w-sm rounded-t-3xl bg-cream-50 p-6 shadow-2xl sm:rounded-3xl">
        {state === "done" ? (
          <div className="text-center">
            <p className="text-lg font-bold text-forest-800">Thanks for letting us know</p>
            <p className="mt-2 text-sm text-muted">Our moderators will review this {targetType}.</p>
            <button onClick={onClose} className="btn-primary mt-5 w-full">Done</button>
          </div>
        ) : (
          <>
            <p className="text-lg font-bold text-forest-800">Report this {targetType}</p>
            <div className="mt-4 space-y-2">
              {REASONS.map((r) => (
                <label key={r} className={`flex cursor-pointer items-center gap-3 rounded-2xl border-2 bg-white px-4 py-3 text-sm ${reason === r ? "border-forest-700" : "border-cream-200"}`}>
                  <input type="radio" name="reason" checked={reason === r} onChange={() => setReason(r)} className="accent-forest-700" />
                  {r}
                </label>
              ))}
            </div>
            {state !== "idle" && state !== "busy" && <p role="alert" className="mt-3 text-sm text-red-700">{state}</p>}
            <div className="mt-5 flex gap-2">
              <button onClick={onClose} className="btn-outline flex-1">Cancel</button>
              <button onClick={send} disabled={state === "busy"} className="btn-primary flex-1">{state === "busy" ? "Sending…" : "Report"}</button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
