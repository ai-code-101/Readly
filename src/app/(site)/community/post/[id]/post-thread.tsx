"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { Avatar } from "@/components/avatar";
import { useAccess } from "@/components/access-provider";
import { Composer } from "@/components/community/composer";
import { AuthorLink, LikeButton, PostCard, ReportDialog } from "@/components/community/post-card";
import { RichText } from "@/components/community/rich-text";
import { ApiError } from "@/lib/access";
import { community, timeAgo, type Comment, type Post } from "@/lib/community";

/** A post with its comments and a reply box. */
export function PostThread({ id }: { id: string }) {
  const router = useRouter();
  const access = useAccess();
  const [post, setPost] = useState<Post | null>(null);
  const [comments, setComments] = useState<Comment[]>([]);
  const [state, setState] = useState<"loading" | "ok" | "missing" | string>("loading");
  const [editing, setEditing] = useState(false);
  const [now] = useState(() => Date.now());
  const signedInAs = access.me?.user.id;

  useEffect(() => {
    let live = true;
    community
      .post(id)
      .then((r) => {
        if (!live) return;
        setPost(r.post);
        setComments(r.comments);
        setState("ok");
      })
      .catch((e) => live && setState(e instanceof ApiError && e.status === 404 ? "missing" : (e as Error).message));
    return () => {
      live = false;
    };
  }, [id, signedInAs]);

  return (
    <main className="mx-auto w-full max-w-2xl px-4 pb-16 pt-8">
      <button onClick={() => (history.length > 1 ? router.back() : router.push("/community"))} className="text-sm font-medium text-forest-800 hover:underline">
        ← Back
      </button>

      {state === "loading" && <div className="mt-6 h-48 animate-pulse rounded-3xl bg-cream-200" />}
      {state === "missing" && (
        <div className="mt-10 text-center">
          <p className="font-display text-3xl text-forest-800">This post isn&apos;t available</p>
          <p className="mt-2 text-sm text-muted">It may have been deleted or removed by a moderator.</p>
          <Link href="/community" className="btn-primary mt-6">Back to Community</Link>
        </div>
      )}
      {state !== "loading" && state !== "missing" && state !== "ok" && <p role="alert" className="mt-6 rounded-2xl bg-red-50 p-4 text-sm text-red-700">{state}</p>}

      {post && state === "ok" && (
        <div className="mt-6 space-y-6">
          {editing ? (
            <Composer editing={post} onCancel={() => setEditing(false)} onPosted={(p) => { setPost(p); setEditing(false); }} />
          ) : (
            <PostCard post={post} now={now} linkToPost={false} onEdit={() => setEditing(true)} onDeleted={() => router.push("/community")} />
          )}

          <section aria-label="Comments">
            <h2 className="mb-3 text-sm font-bold uppercase tracking-wider text-forest-800">
              {comments.length} {comments.length === 1 ? "comment" : "comments"}
            </h2>
            <ul className="space-y-3">
              {comments.map((c) => (
                <CommentItem key={c.id} comment={c} now={now} onDeleted={() => setComments((cs) => cs.filter((x) => x.id !== c.id))} />
              ))}
            </ul>
            <div className="mt-4">
              <Reply postId={post.id} onAdded={(c) => setComments((cs) => [...cs, c])} />
            </div>
          </section>
        </div>
      )}
    </main>
  );
}

function CommentItem({ comment, now, onDeleted }: { comment: Comment; now: number; onDeleted: () => void }) {
  const access = useAccess();
  const [reporting, setReporting] = useState(false);

  async function remove() {
    if (!confirm("Delete this comment?")) return;
    try {
      await community.deleteComment(comment.id);
      onDeleted();
    } catch (e) {
      alert((e as Error).message);
    }
  }

  return (
    <li className="flex gap-3">
      <AuthorLink author={comment.author} size="xs" />
      <div className="min-w-0 flex-1 rounded-2xl rounded-tl-sm bg-white px-4 py-3">
        <p className="text-sm">
          <Link href={`/u/${comment.author.username}`} className="font-bold text-forest-900 hover:underline">{comment.author.displayName || `@${comment.author.username}`}</Link>
          <span className="text-muted"> · {timeAgo(comment.createdAt, now)}</span>
        </p>
        <p className="mt-1 whitespace-pre-wrap break-words text-[15px] text-ink"><RichText text={comment.body} /></p>
        <div className="mt-2 flex items-center gap-4 text-xs text-muted">
          <LikeButton target="comments" id={comment.id} liked={comment.likedByMe} count={comment.likeCount} />
          {comment.mine ? (
            <button onClick={remove} className="hover:text-red-700">Delete</button>
          ) : (
            <button onClick={() => access.ensureProfile() && setReporting(true)} className="hover:text-forest-800">Report</button>
          )}
        </div>
      </div>
      {reporting && <ReportDialog targetType="comment" targetId={comment.id} onClose={() => setReporting(false)} />}
    </li>
  );
}

function Reply({ postId, onAdded }: { postId: string; onAdded: (c: Comment) => void }) {
  const access = useAccess();
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const me = access.me;

  if (!me?.user.hasProfile) {
    return (
      <button onClick={() => access.ensureProfile()} className="w-full rounded-2xl border-2 border-dashed border-cream-300 bg-white/60 px-4 py-4 text-sm text-muted hover:border-forest-700">
        {me ? "Create your profile to comment" : "Sign in to comment"}
      </button>
    );
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      onAdded(await community.comment(postId, body));
      setBody("");
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="flex items-start gap-3">
      <Avatar person={me.user} size="xs" />
      <div className="flex-1">
        <div className="flex items-end gap-2 rounded-2xl border-2 border-cream-200 bg-white px-3 py-2 focus-within:border-forest-700">
          <textarea
            value={body}
            onChange={(e) => setBody(e.target.value)}
            maxLength={2000}
            rows={1}
            placeholder="Write a comment…"
            aria-label="Comment"
            className="max-h-40 min-h-9 flex-1 resize-none bg-transparent py-1.5 text-[15px] outline-none [field-sizing:content]"
          />
          <button disabled={busy || !body.trim()} className="btn-primary px-4 py-1.5 text-sm">{busy ? "…" : "Reply"}</button>
        </div>
        {error && <p role="alert" className="mt-2 text-sm text-red-700">{error}</p>}
      </div>
    </form>
  );
}
