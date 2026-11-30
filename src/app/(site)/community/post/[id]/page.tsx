import type { Metadata } from "next";
import { PostThread } from "./post-thread";

export const metadata: Metadata = { title: "Post" };

export default async function PostPage(props: PageProps<"/community/post/[id]">) {
  const { id } = await props.params;
  return <PostThread id={id} />;
}
