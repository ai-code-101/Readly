import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getAudio, getBook } from "@/lib/api";
import { Player } from "@/components/audio/player";

export async function generateMetadata(props: PageProps<"/listen/[slug]">): Promise<Metadata> {
  const b = await getBook((await props.params).slug);
  return { title: b ? `Listen: ${b.title}` : "Audiobook" };
}

export default async function ListenPage(props: PageProps<"/listen/[slug]">) {
  const { slug } = await props.params;
  const book = await getBook(slug);
  if (!book) notFound();
  const tracks = await getAudio(slug);
  if (tracks.length === 0) notFound();
  return (
    <Player
      book={{ slug: book.slug, title: book.title, author: book.author, coverUrl: book.coverUrl, thumbUrl: book.thumbUrl, isFree: book.isFree }}
      tracks={tracks}
    />
  );
}
