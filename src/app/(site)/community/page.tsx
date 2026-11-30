import type { Metadata } from "next";
import Link from "next/link";
import { Feed } from "@/components/community/feed";
import { getBook, str } from "@/lib/api";

export const metadata: Metadata = { title: "Community", description: "Talk about books with other Readly readers." };

/** Community feed; ?book=<slug> shows one book's discussion. */
export default async function CommunityPage(props: PageProps<"/community">) {
  const sp = await props.searchParams;
  const slug = str(sp.book);
  const sort = str(sp.sort) === "popular" ? "popular" : "latest";
  const book = slug ? await getBook(slug) : null;

  return (
    <main className="mx-auto w-full max-w-2xl px-4 pb-16 pt-8">
      {book ? (
        <>
          <Link href={`/books/${book.slug}`} className="text-sm font-medium text-forest-800 hover:underline">← {book.title}</Link>
          <h1 className="mt-3 font-display text-4xl text-forest-800">Discussion</h1>
          <p className="mt-1 text-sm text-muted">Readers talking about <span className="font-semibold text-ink">{book.title}</span>{book.author ? ` by ${book.author}` : ""}.</p>
        </>
      ) : (
        <>
          <p className="eyebrow">Readly Community</p>
          <h1 className="mt-1 font-display text-4xl text-forest-800">Community</h1>
          <p className="mt-1 text-sm text-muted">Recommendations, questions and book talk from readers like you.</p>
        </>
      )}
      <nav className="mt-6 flex gap-2" aria-label="Sort posts">
        {(["latest", "popular"] as const).map((s) => {
          const qs = new URLSearchParams({ ...(book ? { book: book.slug } : {}), ...(s === "popular" ? { sort: s } : {}) });
          return (
            <Link
              key={s}
              href={`/community${qs.size ? `?${qs}` : ""}`}
              aria-current={sort === s ? "page" : undefined}
              className={`rounded-full px-4 py-1.5 text-sm font-semibold ${sort === s ? "bg-forest-800 text-white" : "border border-cream-300 bg-white text-forest-800"}`}
            >
              {s === "latest" ? "Latest" : "Popular"}
            </Link>
          );
        })}
      </nav>
      <div className="mt-4">
        <Feed key={sort} sort={sort} book={book ? { slug: book.slug, title: book.title } : undefined} />
      </div>
    </main>
  );
}
