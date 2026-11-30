// Community and profile calls from the browser (through /api/v1).
"use client";

import { apiCall as call, json, type Me } from "./access";

export type Author = { username: string; displayName: string; avatarUrl: string };

export type Post = {
  id: string;
  body: string;
  spoiler: boolean;
  likeCount: number;
  commentCount: number;
  likedByMe: boolean;
  mine: boolean;
  editedAt: string | null;
  createdAt: string;
  author: Author;
  book: { slug: string; title: string; author: string; thumbUrl: string } | null;
};

export type Comment = {
  id: string;
  postId: string;
  body: string;
  likeCount: number;
  likedByMe: boolean;
  mine: boolean;
  createdAt: string;
  author: Author;
};

export type PostPage = { items: Post[]; total: number; page: number; pageSize: number };

export type PublicProfile = {
  username: string;
  displayName: string;
  bio: string;
  avatarUrl: string;
  joinedAt: string;
  stats: { posts: number; comments: number; likesReceived: number };
};

export type Notification = {
  id: string;
  kind: "like_post" | "like_comment" | "comment" | "reply" | "mention";
  postId: string;
  commentId: string | null;
  snippet: string;
  actor: Author;
  readAt: string | null;
  createdAt: string;
};

export const NOTIFICATIONS_EVENT = "readly:notifications";

export const notifications = {
  list: () => call<{ items: Notification[]; unread: number }>("/me/notifications"),
  unread: () => call<{ unread: number }>("/me/notifications/unread"),
  markRead: () => call<void>("/me/notifications/read", { method: "POST" }),
};

/** Books to tag a post with (search by title or author). */
export const searchBooks = (q: string) =>
  call<{ items: { slug: string; title: string; author: string; thumbUrl: string }[] }>(
    `/books?q=${encodeURIComponent(q)}&pageSize=6`,
  ).then((r) => r.items);

export const community = {
  posts: (q: { book?: string; user?: string; sort?: "latest" | "popular"; page?: number; pageSize?: number } = {}) => {
    const qs = new URLSearchParams();
    for (const [k, v] of Object.entries(q)) if (v) qs.set(k, String(v));
    return call<PostPage>(`/community/posts?${qs}`);
  },
  post: (id: string) => call<{ post: Post; comments: Comment[] }>(`/community/posts/${id}`),
  createPost: (p: { body: string; spoiler: boolean; bookSlug?: string }) => call<Post>("/community/posts", json("POST", p)),
  updatePost: (id: string, p: { body: string; spoiler: boolean }) => call<Post>(`/community/posts/${id}`, json("PUT", p)),
  deletePost: (id: string) => call<void>(`/community/posts/${id}`, { method: "DELETE" }),
  comment: (postId: string, body: string) => call<Comment>(`/community/posts/${postId}/comments`, json("POST", { body })),
  deleteComment: (id: string) => call<void>(`/community/comments/${id}`, { method: "DELETE" }),
  like: (target: "posts" | "comments", id: string, on: boolean) =>
    call<{ likeCount: number; likedByMe: boolean }>(`/community/${target}/${id}/like`, { method: on ? "PUT" : "DELETE" }),
  report: (targetType: "post" | "comment", targetId: string, reason: string) =>
    call<void>("/community/reports", json("POST", { targetType, targetId, reason })),
};

export const profiles = {
  get: (username: string) => call<PublicProfile>(`/users/${encodeURIComponent(username)}`),
  available: (name: string) =>
    call<{ username: string; available: boolean; reason?: string }>(`/usernames/${encodeURIComponent(name)}`),
  update: (p: { username?: string; displayName?: string; bio?: string }) => call<Me>("/me/profile", json("PUT", p)),
  uploadAvatar: (file: Blob) => {
    const fd = new FormData();
    fd.append("image", file, "avatar");
    return call<Me>("/me/avatar", { method: "PUT", body: fd });
  },
  removeAvatar: () => call<Me>("/me/avatar", { method: "DELETE" }),
};

/** "2h", "3d", or a date for older items. */
export function timeAgo(iso: string, now = Date.now()) {
  const s = Math.max(0, (now - new Date(iso).getTime()) / 1000);
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)}m`;
  if (s < 86400) return `${Math.floor(s / 3600)}h`;
  if (s < 7 * 86400) return `${Math.floor(s / 86400)}d`;
  return new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}
