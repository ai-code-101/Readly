/* eslint-disable @next/next/no-img-element -- profile pictures are served by the Readly API */
type Person = { avatarUrl: string; displayName?: string; username?: string | null };

const SIZES = { xs: "h-7 w-7 text-[11px]", sm: "h-9 w-9 text-xs", md: "h-12 w-12 text-sm", lg: "h-24 w-24 text-2xl" } as const;

/** Profile picture, or the reader's initials on a coloured circle. */
export function Avatar({ person, size = "sm", className = "" }: { person: Person; size?: keyof typeof SIZES; className?: string }) {
  const cls = `${SIZES[size]} shrink-0 rounded-full ${className}`;
  if (person.avatarUrl) return <img src={person.avatarUrl} alt="" className={`${cls} bg-cream-200 object-cover`} />;
  const name = person.displayName || person.username || "?";
  const initials = name.split(/[\s_]+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("");
  return (
    <span aria-hidden className={`${cls} grid place-items-center bg-forest-700 font-bold text-white`}>
      {initials || "?"}
    </span>
  );
}
