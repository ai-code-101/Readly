"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Avatar } from "@/components/avatar";
import { useAccess } from "@/components/access-provider";
import { notifyAccessChanged, type Me } from "@/lib/access";
import { profiles } from "@/lib/community";

const USERNAME_RE = /^[a-z0-9_]{3,20}$/;

type Check = { state: "idle" | "checking" | "ok" | "bad"; message?: string };

/** Create (mode "setup") or edit a community profile. */
export function ProfileForm({ mode, next }: { mode: "setup" | "edit"; next: string }) {
  const router = useRouter();
  const access = useAccess();
  const me = access.me;

  useEffect(() => {
    if (me === null) router.replace(`/signin?next=${encodeURIComponent(mode === "setup" ? next : "/profile")}`);
    if (me && mode === "setup" && me.user.hasProfile) router.replace(next);
  }, [me, mode, next, router]);

  if (!me) return <main className="mx-auto mt-10 h-96 w-full max-w-md animate-pulse rounded-3xl bg-cream-200" />;
  return <Form key={me.user.id} me={me} mode={mode} next={next} />;
}

function Form({ me, mode, next }: { me: Me; mode: "setup" | "edit"; next: string }) {
  const router = useRouter();
  const access = useAccess();
  const [user, setUser] = useState(me.user);
  const [username, setUsername] = useState(me.user.username ?? suggest(me.user.displayName));
  const [displayName, setDisplayName] = useState(me.user.displayName);
  const [bio, setBio] = useState(me.user.bio);
  const [check, setCheck] = useState<Check>({ state: "idle" });
  const [busy, setBusy] = useState(false);
  const [picBusy, setPicBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const clean = username.trim().replace(/^@/, "").toLowerCase();
  const unchanged = clean === (user.username ?? "");

  // Live "is this username free?" check.
  useEffect(() => {
    if (unchanged) return;
    if (!USERNAME_RE.test(clean)) return;
    let live = true;
    const t = setTimeout(async () => {
      setCheck({ state: "checking" });
      try {
        const r = await profiles.available(clean);
        if (live) setCheck(r.available ? { state: "ok", message: `@${r.username} is available` } : { state: "bad", message: r.reason });
      } catch {
        if (live) setCheck({ state: "idle" });
      }
    }, 400);
    return () => {
      live = false;
      clearTimeout(t);
    };
  }, [clean, unchanged]);

  const formatError = clean && !USERNAME_RE.test(clean) ? "3–20 characters: letters, numbers and _" : null;
  const shown: Check = unchanged ? { state: "idle" } : formatError ? { state: "bad", message: formatError } : check;

  async function save(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setSaved(false);
    try {
      const res = await profiles.update({ username: clean, displayName, bio });
      setUser(res.user);
      notifyAccessChanged();
      if (mode === "setup") router.replace(next);
      else setSaved(true);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function pickPicture(file: File | undefined) {
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) return setError("That picture is too large (max 10 MB).");
    setPicBusy(true);
    setError(null);
    try {
      const res = await profiles.uploadAvatar(file);
      setUser(res.user);
      notifyAccessChanged();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setPicBusy(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  async function removePicture() {
    setPicBusy(true);
    try {
      const res = await profiles.removeAvatar();
      setUser(res.user);
      notifyAccessChanged();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setPicBusy(false);
    }
  }

  return (
    <main className="mx-auto w-full max-w-md px-4 pb-16 pt-8">
      <h1 className="text-center font-display text-4xl text-forest-800">{mode === "setup" ? "Create your profile" : "Your profile"}</h1>
      {mode === "setup" && (
        <p className="mx-auto mt-2 max-w-xs text-center text-sm text-muted">This is how other readers will see you in the community.</p>
      )}

      <form onSubmit={save} className="mt-8 rounded-3xl border border-cream-200 bg-white p-6 shadow-sm">
        <div className="flex flex-col items-center gap-3">
          <div className="relative">
            <Avatar person={{ ...user, displayName: displayName || user.displayName, username: clean || user.username }} size="lg" />
            {picBusy && <span className="absolute inset-0 grid place-items-center rounded-full bg-black/40 text-xs text-white">…</span>}
          </div>
          <div className="flex gap-2 text-sm">
            <button type="button" onClick={() => fileRef.current?.click()} disabled={picBusy} className="btn-outline px-4 py-1.5">
              {user.avatarUrl ? "Change picture" : "Add a picture"}
            </button>
            {user.avatarUrl && (
              <button type="button" onClick={removePicture} disabled={picBusy} className="rounded-full px-3 py-1.5 font-semibold text-red-700 hover:bg-red-50">
                Remove
              </button>
            )}
          </div>
          <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp,image/gif" className="hidden" onChange={(e) => pickPicture(e.target.files?.[0])} />
        </div>

        <label className="mt-6 block text-xs font-bold uppercase tracking-wider text-forest-800" htmlFor="pf-username">Username</label>
        <div className={`mt-2 flex items-center rounded-2xl border-2 bg-white px-4 py-3 ${shown.state === "bad" ? "border-red-300" : shown.state === "ok" ? "border-forest-600" : "border-cream-200"} focus-within:border-forest-700`}>
          <span className="font-semibold text-muted">@</span>
          <input
            id="pf-username"
            value={username}
            onChange={(e) => { setUsername(e.target.value.replace(/\s/g, "")); setSaved(false); }}
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            maxLength={21}
            required
            className="min-w-0 flex-1 bg-transparent pl-0.5 outline-none"
          />
        </div>
        <p className={`mt-1.5 min-h-5 text-xs ${shown.state === "bad" ? "text-red-700" : shown.state === "ok" ? "text-forest-700" : "text-muted"}`} aria-live="polite">
          {shown.state === "checking" ? "Checking…" : shown.message ?? "Unique to you. Letters, numbers and _."}
        </p>

        <label className="mt-4 block text-xs font-bold uppercase tracking-wider text-forest-800" htmlFor="pf-name">Display name</label>
        <input
          id="pf-name"
          value={displayName}
          onChange={(e) => { setDisplayName(e.target.value); setSaved(false); }}
          maxLength={50}
          placeholder="e.g. Ama Mensah"
          className="mt-2 w-full rounded-2xl border-2 border-cream-200 px-4 py-3 outline-none focus:border-forest-700"
        />

        <label className="mt-4 block text-xs font-bold uppercase tracking-wider text-forest-800" htmlFor="pf-bio">Bio <span className="font-normal normal-case text-muted">(optional)</span></label>
        <textarea
          id="pf-bio"
          value={bio}
          onChange={(e) => { setBio(e.target.value); setSaved(false); }}
          maxLength={200}
          rows={3}
          placeholder="What do you love to read?"
          className="mt-2 w-full resize-none rounded-2xl border-2 border-cream-200 px-4 py-3 outline-none focus:border-forest-700"
        />
        <p className="text-right text-[11px] text-muted">{bio.length}/200</p>

        {error && <p role="alert" className="mt-3 rounded-xl bg-red-50 px-3 py-2 text-center text-sm text-red-700">{error}</p>}
        {saved && <p role="status" className="mt-3 rounded-xl bg-forest-50 px-3 py-2 text-center text-sm text-forest-800">Profile saved</p>}

        <button disabled={busy || shown.state === "bad" || shown.state === "checking" || !clean} className="btn-primary mt-5 w-full py-3.5 text-base">
          {busy ? "Saving…" : mode === "setup" ? "Create profile" : "Save changes"}
        </button>
      </form>

      {mode === "edit" && (
        <div className="mt-6 flex flex-col items-center gap-3 text-sm">
          {user.username && <Link href={`/u/${user.username}`} className="font-semibold text-forest-700 underline">View your public profile</Link>}
          <p className="text-xs text-muted">Signed in as {user.email ?? "your Google account"}</p>
          <button onClick={() => access.signOut().then(() => router.push("/"))} className="font-semibold text-red-700 underline">Sign out</button>
        </div>
      )}
    </main>
  );
}

/** A starting username from the Google name: "Ama Mensah" -> "ama_mensah". */
function suggest(name: string) {
  const s = name.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 20);
  return s.length >= 3 ? s : "";
}
