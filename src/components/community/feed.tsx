"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { community, type Post } from "@/lib/community";
import { Composer } from "./composer";
import { PostCard } from "./post-card";

/**
 * A list of posts with an optional composer on top. Used for the Community
 * feed (all posts), a book's discussion (book) and a reader's profile (user).
 */
export function Feed({
  book,
  user,
  compose = true,
  pageSize = 15,
  limit,
  empty,
  sort,
}: {
  book?: { slug: string; title: string };
  user?: string;
  compose?: boolean;
  pageSize?: number;
  /** Show at most this many posts and a "See all" link (book page preview). */
  limit?: number;
  empty?: string;
  sort?: "latest" | "popular";
}) {
  const [posts, setPosts] = useState<Post[] | null>(null);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [now] = useState(() => Date.now());
  const bookSlug = book?.slug;

  const load = useCallback(
    async (p: number) => {
      try {
        const r = await community.posts({ book: bookSlug, user, sort, page: p, pageSize: limit ?? pageSize });
        setPosts((prev) => (p === 1 || !prev ? r.items : [...prev, ...r.items.filter((x) => !prev.some((y) => y.id === x.id))]));
        setTotal(r.total);
        setPage(p);
        setError(null);
      } catch (e) {
        setError((e as Error).message);
      }
    },
    [bookSlug, user, sort, limit, pageSize],
  );

  useEffect(() => {
    // Initial load from the API (external system).
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load(1);
  }, [load]);

  const replace = (p: Post) => setPosts((prev) => prev?.map((x) => (x.id === p.id ? p : x)) ?? null);
  const remove = (id: string) => {
    setPosts((prev) => prev?.filter((x) => x.id !== id) ?? null);
    setTotal((t) => t - 1);
  };

  return (
    <div className="space-y-4">
      {compose && (
        <Composer
          book={book}
          onPosted={(p) => {
            setPosts((prev) => [p, ...(prev ?? [])]);
            setTotal((t) => t + 1);
          }}
        />
      )}

      {error && (
        <p role="alert" className="rounded-2xl bg-red-50 p-4 text-center text-sm text-red-700">
          {error} <button onClick={() => load(1)} className="ml-2 font-semibold underline">Try again</button>
        </p>
      )}

      {!posts && !error && [0, 1].map((i) => <div key={i} className="h-36 animate-pulse rounded-3xl bg-cream-200" />)}

      {posts?.length === 0 && (
        <p className="rounded-3xl border border-cream-200 bg-white/60 p-8 text-center text-sm text-muted">{empty ?? "No posts yet. Be the first!"}</p>
      )}

      {posts?.map((p) =>
        editing === p.id ? (
          <Composer key={p.id} editing={p} book={book} onCancel={() => setEditing(null)} onPosted={(np) => { replace(np); setEditing(null); }} />
        ) : (
          <PostCard key={p.id} post={p} now={now} onDeleted={() => remove(p.id)} onEdit={() => setEditing(p.id)} />
        ),
      )}

      {posts && limit && total > posts.length && book && (
        <Link href={`/community?book=${encodeURIComponent(book.slug)}`} className="btn-outline w-full">See all {total} posts</Link>
      )}
      {posts && !limit && posts.length < total && (
        <button onClick={() => load(page + 1)} className="btn-outline w-full">Load more</button>
      )}
    </div>
  );
}
