import type { Metadata } from "next";
import { PublicProfileView } from "./public-profile";

export async function generateMetadata(props: PageProps<"/u/[username]">): Promise<Metadata> {
  return { title: `@${(await props.params).username}` };
}

export default async function UserPage(props: PageProps<"/u/[username]">) {
  const { username } = await props.params;
  return <PublicProfileView username={decodeURIComponent(username)} />;
}
