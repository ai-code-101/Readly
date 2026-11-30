import type { Metadata } from "next";
import { safeNext } from "@/lib/next-url";
import { ProfileForm } from "../profile-form";

export const metadata: Metadata = { title: "Create your profile" };

export default async function ProfileSetupPage(props: PageProps<"/profile/setup">) {
  const next = safeNext((await props.searchParams).next, "/community");
  return <ProfileForm mode="setup" next={next} />;
}
