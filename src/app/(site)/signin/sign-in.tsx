"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { GoogleSignIn } from "@/components/google-sign-in";
import { useAccess } from "@/components/access-provider";
import { Logo } from "@/components/logo";
import type { Me } from "@/lib/access";

const PERKS = [
  ["💬", "Join book discussions and the Readly community"],
  ["👤", "Your own profile with a unique username and picture"],
  ["🔖", "Keep your reading progress across devices"],
];

/** Optional account: reading and listening never need one, the community does. */
export function SignIn({ next }: { next: string }) {
  const router = useRouter();
  const access = useAccess();

  const proceed = (me: Me) => {
    router.replace(me.user.hasProfile ? next : `/profile/setup?next=${encodeURIComponent(next)}`);
  };

  // Already signed in (e.g. came back to this page): carry on.
  const me = access.me;
  useEffect(() => {
    if (me) router.replace(me.user.hasProfile ? next : `/profile/setup?next=${encodeURIComponent(next)}`);
  }, [me, next, router]);

  return (
    <main className="mx-auto w-full max-w-md px-4 pb-16 pt-10">
      <div className="rounded-3xl border border-cream-200 bg-white px-6 py-10 text-center shadow-sm">
        <Logo className="mx-auto w-fit text-forest-800" />
        <h1 className="mt-6 font-display text-4xl text-forest-800">Join Readly</h1>
        <p className="mx-auto mt-2 max-w-xs text-sm text-muted">
          Create a free account to take part in the community. Reading and listening work without one.
        </p>
        <ul className="mx-auto mt-6 max-w-xs space-y-3 text-left text-sm text-forest-900">
          {PERKS.map(([icon, text]) => (
            <li key={text} className="flex gap-3"><span aria-hidden>{icon}</span>{text}</li>
          ))}
        </ul>
        <div className="mt-8">
          <GoogleSignIn onSignedIn={proceed} />
        </div>
        <p className="mt-6 text-xs text-muted">
          By continuing you agree to be kind in the community. We only use your Google name and email to create your account.
        </p>
      </div>
      <p className="mt-6 text-center text-sm">
        <Link href="/" className="font-semibold text-forest-700 underline">Not now, keep reading</Link>
      </p>
    </main>
  );
}
