import Link from "next/link";
import type { ReactNode } from "react";

// @username, or an http(s) link.
const TOKEN = /(^|[^a-zA-Z0-9_@])@([a-zA-Z0-9_]{3,20})\b|(https?:\/\/[^\s<]+[^\s<.,;:!?)\]'"])/g;

/** Post / comment text with clickable @mentions and links. */
export function RichText({ text }: { text: string }) {
  const out: ReactNode[] = [];
  let last = 0;
  let i = 0;
  for (const m of text.matchAll(TOKEN)) {
    const start = m.index ?? 0;
    if (m[2]) {
      const at = start + m[1]!.length;
      out.push(text.slice(last, at));
      out.push(
        <Link key={i++} href={`/u/${m[2].toLowerCase()}`} className="font-semibold text-forest-700 hover:underline" onClick={(e) => e.stopPropagation()}>
          @{m[2]}
        </Link>,
      );
      last = at + m[2].length + 1;
    } else if (m[3]) {
      out.push(text.slice(last, start));
      out.push(
        <a key={i++} href={m[3]} target="_blank" rel="noopener noreferrer nofollow ugc" className="break-all text-forest-700 underline" onClick={(e) => e.stopPropagation()}>
          {m[3].replace(/^https?:\/\//, "")}
        </a>,
      );
      last = start + m[3].length;
    }
  }
  out.push(text.slice(last));
  return <>{out}</>;
}
