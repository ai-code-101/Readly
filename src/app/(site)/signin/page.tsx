import type { Metadata } from "next";
import { str } from "@/lib/api";
import { safeNext } from "@/lib/next-url";
import { SignIn } from "./sign-in";

export const metadata: Metadata = { title: "Sign in" };

/** /signin (or /signin?mode=signup to open on "Create account"). */
export default async function SignInPage(props: PageProps<"/signin">) {
  const sp = await props.searchParams;
  return <SignIn next={safeNext(sp.next, "/community")} initialMode={str(sp.mode) === "signup" ? "signup" : "signin"} />;
}
