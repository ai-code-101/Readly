import type { Metadata } from "next";
import { safeNext } from "@/lib/next-url";
import { SignIn } from "./sign-in";

export const metadata: Metadata = { title: "Sign in" };

export default async function SignInPage(props: PageProps<"/signin">) {
  const next = safeNext((await props.searchParams).next, "/community");
  return <SignIn next={next} />;
}
