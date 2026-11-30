"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Avatar } from "@/components/avatar";
import { AvatarCropper } from "@/components/avatar-cropper";
import { useAccess } from "@/components/access-provider";
import { auth, notifyAccessChanged, type Me } from "@/lib/access";
import { profiles } from "@/lib/community";
import { cleanUsername, useUsernameCheck } from "@/lib/use-username";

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
  const [busy, setBusy] = useState(false);
  const [picBusy, setPicBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const [cropping, setCropping] = useState<File | null>(null);

  const clean = cleanUsername(username);

  const shown = useUsernameCheck(clean, user.username);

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

  // Choosing a photo opens the cropper; the cropped square is what gets uploaded.
  function pickPicture(file: File | undefined) {
    if (fileRef.current) fileRef.current.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) return setError("Choose a photo (JPEG, PNG, WebP or GIF).");
    if (file.size > 40 * 1024 * 1024) return setError("That picture is too large (max 40 MB).");
    setError(null);
    setCropping(file);
  }

  async function uploadCropped(blob: Blob) {
    setCropping(null);
    setPicBusy(true);
    setError(null);
    try {
      const res = await profiles.uploadAvatar(blob);
      setUser(res.user);
      notifyAccessChanged();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setPicBusy(false);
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
          <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(e) => pickPicture(e.target.files?.[0])} />
          {cropping && <AvatarCropper file={cropping} onCancel={() => setCropping(null)} onDone={uploadCropped} />}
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

      {mode === "edit" && user.email && <PasswordSection hasPassword={user.hasPassword} onSaved={() => setUser({ ...user, hasPassword: true })} />}

      {mode === "edit" && (
        <div className="mt-6 flex flex-col items-center gap-3 text-sm">
          {user.username && <Link href={`/u/${user.username}`} className="font-semibold text-forest-700 underline">View your public profile</Link>}
          <p className="text-xs text-muted">Signed in as {user.email ?? "your Google account"}{user.googleLinked ? " · Google" : ""}</p>
          <button onClick={() => access.signOut().then(() => router.push("/"))} className="font-semibold text-red-700 underline">Sign out</button>
        </div>
      )}
    </main>
  );
}

/** Change the password, or add one to an account that signs in with Google. */
function PasswordSection({ hasPassword, onSaved }: { hasPassword: boolean; onSaved: () => void }) {
  const [open, setOpen] = useState(false);
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [state, setState] = useState<"idle" | "busy" | "saved" | string>("idle");

  async function submit(e: FormEvent) {
    e.preventDefault();
    setState("busy");
    try {
      await auth.changePassword(current, next);
      setCurrent("");
      setNext("");
      setState("saved");
      setOpen(false);
      onSaved();
    } catch (err) {
      setState((err as Error).message);
    }
  }

  return (
    <section className="mt-6 rounded-3xl border border-cream-200 bg-white p-6">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="font-bold text-forest-800">Password</p>
          <p className="text-xs text-muted">{hasPassword ? "Sign in with your email and password." : "Add a password to also sign in with your email."}</p>
        </div>
        {!open && <button onClick={() => { setOpen(true); setState("idle"); }} className="btn-outline px-4 py-1.5 text-sm">{hasPassword ? "Change" : "Add"}</button>}
      </div>
      {state === "saved" && <p role="status" className="mt-3 text-sm text-forest-700">Password saved.</p>}
      {open && (
        <form onSubmit={submit} className="mt-4 space-y-3">
          {hasPassword && (
            <input type="password" value={current} onChange={(e) => setCurrent(e.target.value)} autoComplete="current-password" required placeholder="Current password"
              className="w-full rounded-2xl border-2 border-cream-200 px-4 py-3 outline-none focus:border-forest-700" />
          )}
          <input type="password" value={next} onChange={(e) => setNext(e.target.value)} autoComplete="new-password" required minLength={8} maxLength={72} placeholder="New password (8+ characters)"
            className="w-full rounded-2xl border-2 border-cream-200 px-4 py-3 outline-none focus:border-forest-700" />
          {state !== "idle" && state !== "busy" && state !== "saved" && <p role="alert" className="text-sm text-red-700">{state}</p>}
          <div className="flex gap-2">
            <button type="button" onClick={() => setOpen(false)} className="btn-outline flex-1">Cancel</button>
            <button disabled={state === "busy" || next.length < 8} className="btn-primary flex-1">{state === "busy" ? "Saving…" : "Save password"}</button>
          </div>
        </form>
      )}
    </section>
  );
}

/** A starting username from the Google name: "Ama Mensah" -> "ama_mensah". */
function suggest(name: string) {
  const s = name.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 20);
  return s.length >= 3 ? s : "";
}
