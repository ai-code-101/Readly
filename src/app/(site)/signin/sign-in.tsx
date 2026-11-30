"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { GoogleSignIn } from "@/components/google-sign-in";
import { useAccess } from "@/components/access-provider";
import { Logo } from "@/components/logo";
import { auth, notifyAccessChanged, type Me } from "@/lib/access";
import { cleanUsername, useUsernameCheck } from "@/lib/use-username";

type Mode = "signin" | "signup";

/**
 * Optional account: reading and listening never need one, the community does.
 * Sign in or create an account with email + password, or continue with Google.
 */
export function SignIn({ next, initialMode }: { next: string; initialMode: Mode }) {
  const router = useRouter();
  const access = useAccess();
  const [mode, setMode] = useState<Mode>(initialMode);

  // Accounts without a username (Google sign-ins) pick one before continuing.
  const proceed = (me: Me) => {
    router.replace(me.user.hasProfile ? next : `/profile/setup?next=${encodeURIComponent(next)}`);
  };

  const me = access.me;
  useEffect(() => {
    if (me) router.replace(me.user.hasProfile ? next : `/profile/setup?next=${encodeURIComponent(next)}`);
  }, [me, next, router]);

  return (
    <main className="mx-auto w-full max-w-md px-4 pb-16 pt-8">
      <div className="rounded-3xl border border-cream-200 bg-white px-6 py-8 shadow-sm">
        <div className="text-center">
          <Logo className="text-forest-800" />
          <h1 className="mt-5 font-display text-4xl text-forest-800">{mode === "signup" ? "Create your account" : "Welcome back"}</h1>
          <p className="mx-auto mt-2 max-w-xs text-sm text-muted">
            {mode === "signup"
              ? "Join the Readly community. Reading and listening work without an account."
              : "Sign in to join discussions and keep your profile."}
          </p>
        </div>

        <div className="mt-6 grid grid-cols-2 rounded-full bg-cream-100 p-1 text-sm font-semibold" role="tablist">
          {(["signin", "signup"] as const).map((m) => (
            <button
              key={m}
              role="tab"
              aria-selected={mode === m}
              onClick={() => setMode(m)}
              className={`rounded-full py-2 transition ${mode === m ? "bg-white text-forest-800 shadow-sm" : "text-muted"}`}
            >
              {m === "signin" ? "Sign in" : "Create account"}
            </button>
          ))}
        </div>

        <div className="mt-6">
          {mode === "signup" ? <SignUpForm onDone={proceed} /> : <SignInForm onDone={proceed} onCreate={() => setMode("signup")} />}
        </div>

        <div className="my-6 flex items-center gap-3 text-xs text-muted">
          <span className="h-px flex-1 bg-cream-200" /> or <span className="h-px flex-1 bg-cream-200" />
        </div>
        <GoogleSignIn onSignedIn={proceed} />

        <p className="mt-6 text-center text-xs text-muted">
          By continuing you agree to be kind in the community. We store your email to manage your account; other readers only see your username.
        </p>
      </div>
      <p className="mt-6 text-center text-sm">
        <Link href="/" className="font-semibold text-forest-700 underline">Not now, keep reading</Link>
      </p>
    </main>
  );
}

function SignInForm({ onDone, onCreate }: { onDone: (me: Me) => void; onCreate: () => void }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const me = await auth.signIn(email, password);
      notifyAccessChanged();
      onDone(me);
    } catch (err) {
      setError(sentence((err as Error).message));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <Field label="Email" id="si-email">
        <input id="si-email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@gmail.com" className={INPUT} />
      </Field>
      <Field label="Password" id="si-password">
        <PasswordInput id="si-password" value={password} onChange={setPassword} autoComplete="current-password" />
      </Field>
      {error && <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-center text-sm text-red-700">{error}</p>}
      <button disabled={busy} className="btn-primary w-full py-3.5 text-base">{busy ? "Signing in…" : "Sign in"}</button>
      <p className="text-center text-sm text-muted">
        New to Readly? <button type="button" onClick={onCreate} className="font-semibold text-forest-700 underline">Create an account</button>
      </p>
    </form>
  );
}

function SignUpForm({ onDone }: { onDone: (me: Me) => void }) {
  const [username, setUsername] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const clean = cleanUsername(username);
  const check = useUsernameCheck(clean);
  const shortPassword = password.length > 0 && password.length < 8;

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const me = await auth.signUp({ email, password, username: clean, displayName });
      notifyAccessChanged();
      onDone(me);
    } catch (err) {
      setError(sentence((err as Error).message));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <Field label="Username" id="su-username" hint={check.state === "checking" ? "Checking…" : check.message ?? "Unique to you. Letters, numbers and _."} tone={check.state}>
        <div className={`flex items-center rounded-2xl border-2 bg-white px-4 py-3 focus-within:border-forest-700 ${check.state === "bad" ? "border-red-300" : check.state === "ok" ? "border-forest-600" : "border-cream-200"}`}>
          <span className="font-semibold text-muted">@</span>
          <input
            id="su-username"
            value={username}
            onChange={(e) => setUsername(e.target.value.replace(/\s/g, ""))}
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            maxLength={21}
            required
            placeholder="ama_reads"
            className="min-w-0 flex-1 bg-transparent pl-0.5 outline-none placeholder:text-muted/60"
          />
        </div>
      </Field>
      <Field label="Name" id="su-name" optional>
        <input id="su-name" value={displayName} onChange={(e) => setDisplayName(e.target.value)} maxLength={50} autoComplete="name" placeholder="e.g. Ama Mensah" className={INPUT} />
      </Field>
      <Field label="Email" id="su-email">
        <input id="su-email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@gmail.com" className={INPUT} />
      </Field>
      <Field label="Password" id="su-password" hint="At least 8 characters" tone={shortPassword ? "bad" : "idle"}>
        <PasswordInput id="su-password" value={password} onChange={setPassword} autoComplete="new-password" />
      </Field>
      {error && <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-center text-sm text-red-700">{error}</p>}
      <button disabled={busy || check.state === "bad" || check.state === "checking" || !clean || password.length < 8} className="btn-primary w-full py-3.5 text-base">
        {busy ? "Creating account…" : "Create account"}
      </button>
    </form>
  );
}

const INPUT = "w-full rounded-2xl border-2 border-cream-200 bg-white px-4 py-3 outline-none placeholder:text-muted/60 focus:border-forest-700";

function Field({ label, id, hint, tone = "idle", optional, children }: { label: string; id: string; hint?: string; tone?: string; optional?: boolean; children: ReactNode }) {
  return (
    <div>
      <label htmlFor={id} className="block text-xs font-bold uppercase tracking-wider text-forest-800">
        {label} {optional && <span className="font-normal normal-case text-muted">(optional)</span>}
      </label>
      <div className="mt-2">{children}</div>
      {hint && (
        <p className={`mt-1.5 text-xs ${tone === "bad" ? "text-red-700" : tone === "ok" ? "text-forest-700" : "text-muted"}`} aria-live="polite">{hint}</p>
      )}
    </div>
  );
}

function PasswordInput({ id, value, onChange, autoComplete }: { id: string; value: string; onChange: (v: string) => void; autoComplete: string }) {
  const [show, setShow] = useState(false);
  return (
    <div className="flex items-center rounded-2xl border-2 border-cream-200 bg-white pr-2 focus-within:border-forest-700">
      <input
        id={id}
        type={show ? "text" : "password"}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        autoComplete={autoComplete}
        required
        maxLength={72}
        className="min-w-0 flex-1 bg-transparent px-4 py-3 outline-none"
      />
      <button type="button" onClick={() => setShow(!show)} className="rounded-full px-3 py-1 text-xs font-semibold text-forest-700 hover:bg-cream-100" aria-label={show ? "Hide password" : "Show password"}>
        {show ? "Hide" : "Show"}
      </button>
    </div>
  );
}

/** API messages are lower-case fragments; show them as a sentence. */
function sentence(s: string) {
  return s ? s[0]!.toUpperCase() + s.slice(1) + (/[.!?]$/.test(s) ? "" : ".") : s;
}
