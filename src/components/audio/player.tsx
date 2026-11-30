"use client";

/* eslint-disable @next/next/no-img-element -- covers are served by the Readly API */
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { useAccess } from "@/components/access-provider";
import type { AudioTrack } from "@/lib/api";
import { clock, listenTime } from "@/lib/duration";

type Book = { slug: string; title: string; author: string; coverUrl: string; thumbUrl: string; isFree: boolean };
type Saved = { id: string; t: number; rate: number };

const SPEEDS = [0.75, 1, 1.25, 1.5, 1.75, 2];
const SLEEP = [15, 30, 45, 60] as const;
const key = (slug: string) => `readly:listen:${slug}`;

function loadSaved(slug: string): Saved | null {
  try {
    const v = JSON.parse(localStorage.getItem(key(slug)) ?? "null");
    return v && typeof v.id === "string" ? v : null;
  } catch {
    return null;
  }
}

/** Audiobook player: chapters, seek, ±15/30 s, speed, sleep timer, resume, lock-screen controls. */
export function Player({ book, tracks }: { book: Book; tracks: AudioTrack[] }) {
  const router = useRouter();
  const access = useAccess();
  const unlocked = access.canRead({ slug: book.slug, isFree: book.isFree });

  if (access.me === undefined) return <main className="mx-auto mt-10 h-[28rem] w-full max-w-md animate-pulse rounded-3xl bg-cream-200" />;
  if (!unlocked) {
    return (
      <main className="mx-auto w-full max-w-md px-4 pb-16 pt-10 text-center">
        <Cover book={book} />
        <h1 className="mt-6 font-display text-3xl text-forest-800">{book.title}</h1>
        <p className="mt-2 text-sm text-muted">This audiobook is part of Readly Premium. Subscribe, or use one of your free books.</p>
        <button
          onClick={() => access.openPaywall({ slug: book.slug, title: book.title, author: book.author, thumbUrl: book.thumbUrl }, () => router.refresh())}
          className="btn-primary mt-6 w-full py-3.5"
        >
          Unlock to listen
        </button>
        <Link href={`/books/${book.slug}`} className="mt-4 inline-block text-sm font-semibold text-forest-700 underline">Back to book</Link>
      </main>
    );
  }
  return <Unlocked book={book} tracks={tracks} />;
}

function Unlocked({ book, tracks }: { book: Book; tracks: AudioTrack[] }) {
  const audio = useRef<HTMLAudioElement>(null);
  const [saved] = useState(() => loadSaved(book.slug));
  const [index, setIndex] = useState(() => Math.max(0, tracks.findIndex((t) => t.id === saved?.id)));
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(tracks[0]?.durationSeconds ?? 0);
  const [rate, setRate] = useState(saved?.rate ?? 1);
  const [sleep, setSleep] = useState<{ minutes: number; until: number } | "chapter" | null>(null);
  const [showChapters, setShowChapters] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const resumeAt = useRef<number | null>(saved && tracks[index]?.id === saved.id ? saved.t : null);
  const autoplay = useRef(false);
  const track = tracks[index];

  const persist = useCallback(() => {
    const a = audio.current;
    if (!a || !track) return;
    try {
      localStorage.setItem(key(book.slug), JSON.stringify({ id: track.id, t: Math.floor(a.currentTime), rate } satisfies Saved));
    } catch {}
  }, [book.slug, track, rate]);

  const go = useCallback((i: number, play: boolean) => {
    if (i < 0 || i >= tracks.length) return;
    autoplay.current = play;
    resumeAt.current = null;
    setTime(0);
    setIndex(i);
  }, [tracks.length]);

  const toggle = useCallback(() => {
    const a = audio.current;
    if (!a) return;
    if (a.paused) a.play().catch((e) => setError(e.message));
    else a.pause();
  }, []);

  const seekBy = useCallback((d: number) => {
    const a = audio.current;
    if (a) a.currentTime = Math.min(Math.max(0, a.currentTime + d), a.duration || Infinity);
  }, []);

  // Speed applies to every chapter.
  useEffect(() => {
    if (audio.current) audio.current.playbackRate = rate;
  }, [rate, index]);

  // Save position regularly and when leaving the page.
  useEffect(() => {
    const t = setInterval(persist, 5000);
    window.addEventListener("pagehide", persist);
    return () => {
      clearInterval(t);
      window.removeEventListener("pagehide", persist);
      persist();
    };
  }, [persist]);

  // Sleep timer.
  useEffect(() => {
    if (!sleep || sleep === "chapter") return;
    const t = setTimeout(() => {
      audio.current?.pause();
      setSleep(null);
    }, Math.max(0, sleep.until - Date.now()));
    return () => clearTimeout(t);
  }, [sleep]);

  // Lock-screen / headphone controls.
  useEffect(() => {
    if (!("mediaSession" in navigator) || !track) return;
    const ms = navigator.mediaSession;
    ms.metadata = new MediaMetadata({
      title: track.title,
      artist: book.author,
      album: book.title,
      artwork: book.coverUrl ? [{ src: new URL(book.coverUrl, location.href).href, sizes: "512x768" }] : [],
    });
    const handlers: [MediaSessionAction, MediaSessionActionHandler][] = [
      ["play", () => audio.current?.play()],
      ["pause", () => audio.current?.pause()],
      ["seekbackward", () => seekBy(-15)],
      ["seekforward", () => seekBy(30)],
      ["previoustrack", () => go(index - 1, true)],
      ["nexttrack", () => go(index + 1, true)],
      ["seekto", (d) => { if (audio.current && d.seekTime != null) audio.current.currentTime = d.seekTime; }],
    ];
    for (const [a, h] of handlers) {
      try { ms.setActionHandler(a, h); } catch {}
    }
    return () => {
      for (const [a] of handlers) {
        try { ms.setActionHandler(a, null); } catch {}
      }
    };
  }, [track, index, book, go, seekBy]);

  const remaining = duration ? duration - time : 0;
  const sleepLabel = sleep === "chapter" ? "End of chapter" : sleep ? `${sleep.minutes} min` : "Off";

  return (
    <main className="mx-auto w-full max-w-md px-4 pb-16 pt-6">
      <div className="flex items-center justify-between">
        <Link href={`/books/${book.slug}`} className="text-sm font-medium text-forest-800 hover:underline">← Book</Link>
        <span className="text-xs font-semibold uppercase tracking-wider text-muted">Audiobook</span>
      </div>

      <div className="mt-6"><Cover book={book} /></div>
      <div className="mt-6 text-center">
        <p className="text-xs font-semibold uppercase tracking-wider text-forest-700">Chapter {index + 1} of {tracks.length}</p>
        <h1 className="mt-1 line-clamp-2 font-display text-2xl leading-snug text-forest-800">{track.title}</h1>
        <p className="mt-1 text-sm text-muted">{book.title}{book.author ? ` · ${book.author}` : ""}</p>
      </div>

      <audio
        ref={audio}
        key={track.id}
        src={track.url}
        preload="metadata"
        onLoadedMetadata={(e) => {
          const a = e.currentTarget;
          a.playbackRate = rate;
          if (Number.isFinite(a.duration)) setDuration(a.duration);
          if (resumeAt.current) {
            a.currentTime = resumeAt.current;
            resumeAt.current = null;
          }
          if (autoplay.current) a.play().catch(() => {});
        }}
        onTimeUpdate={(e) => setTime(e.currentTarget.currentTime)}
        onPlay={() => { setPlaying(true); setError(null); }}
        onPause={() => { setPlaying(false); persist(); }}
        onEnded={() => {
          if (sleep === "chapter") {
            setSleep(null);
            setPlaying(false);
            go(index + 1, false);
          } else if (index + 1 < tracks.length) go(index + 1, true);
          else setPlaying(false);
        }}
        onError={() => setError("This chapter couldn't be loaded. Check your connection and try again.")}
      />

      <div className="mt-6">
        <input
          type="range"
          min={0}
          max={duration || 0}
          step={1}
          value={Math.min(time, duration || 0)}
          onChange={(e) => { if (audio.current) audio.current.currentTime = Number(e.target.value); }}
          aria-label="Position"
          className="w-full accent-forest-700"
        />
        <div className="flex justify-between text-xs tabular-nums text-muted">
          <span>{clock(time)}</span>
          <span>-{clock(remaining)}</span>
        </div>
      </div>

      <div className="mt-4 flex items-center justify-center gap-4">
        <IconButton label="Previous chapter" onClick={() => go(index - 1, playing)} disabled={index === 0}><path d="M6 5v14M19 5L9 12l10 7z" /></IconButton>
        <IconButton label="Back 15 seconds" onClick={() => seekBy(-15)}><path d="M11 5L4 12l7 7M20 5l-7 7 7 7" /></IconButton>
        <button onClick={toggle} className="grid h-16 w-16 place-items-center rounded-full bg-forest-800 text-white shadow-lg hover:bg-forest-700" aria-label={playing ? "Pause" : "Play"}>
          <svg width="26" height="26" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
            {playing ? <path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z" /> : <path d="M8 5v14l11-7z" />}
          </svg>
        </button>
        <IconButton label="Forward 30 seconds" onClick={() => seekBy(30)}><path d="M13 5l7 7-7 7M4 5l7 7-7 7" /></IconButton>
        <IconButton label="Next chapter" onClick={() => go(index + 1, playing)} disabled={index + 1 >= tracks.length}><path d="M18 5v14M5 5l10 7-10 7z" /></IconButton>
      </div>
      <div className="mt-1 flex justify-center gap-[4.4rem] text-[10px] text-muted" aria-hidden><span>15s</span><span>30s</span></div>

      {error && <p role="alert" className="mt-4 rounded-xl bg-red-50 px-3 py-2 text-center text-sm text-red-700">{error}</p>}

      <div className="mt-6 grid grid-cols-3 gap-2 text-sm">
        <button
          onClick={() => setRate(SPEEDS[(SPEEDS.indexOf(rate) + 1) % SPEEDS.length] ?? 1)}
          className="rounded-2xl border border-cream-200 bg-white px-3 py-2.5"
          aria-label="Playback speed"
        >
          <span className="block text-[10px] uppercase tracking-wider text-muted">Speed</span>
          <span className="font-bold text-forest-800">{rate}×</span>
        </button>
        <button
          onClick={() => {
            // Off -> 15 -> 30 -> 45 -> 60 min -> end of chapter -> off
            if (sleep === "chapter") return setSleep(null);
            const i = sleep ? SLEEP.indexOf(sleep.minutes as (typeof SLEEP)[number]) + 1 : 0;
            setSleep(i < SLEEP.length ? { minutes: SLEEP[i]!, until: Date.now() + SLEEP[i]! * 60000 } : "chapter");
          }}
          className="rounded-2xl border border-cream-200 bg-white px-3 py-2.5"
          aria-label="Sleep timer"
        >
          <span className="block text-[10px] uppercase tracking-wider text-muted">Sleep timer</span>
          <span className="font-bold text-forest-800">{sleepLabel}</span>
        </button>
        <button onClick={() => setShowChapters(!showChapters)} className="rounded-2xl border border-cream-200 bg-white px-3 py-2.5" aria-expanded={showChapters}>
          <span className="block text-[10px] uppercase tracking-wider text-muted">Chapters</span>
          <span className="font-bold text-forest-800">{tracks.length}</span>
        </button>
      </div>

      {showChapters && (
        <ol className="mt-4 divide-y divide-cream-200 overflow-hidden rounded-2xl border border-cream-200 bg-white">
          {tracks.map((t, i) => (
            <li key={t.id}>
              <button onClick={() => { go(i, true); setShowChapters(false); }} className={`flex w-full items-center gap-3 px-4 py-3 text-left text-sm ${i === index ? "bg-forest-50" : "hover:bg-cream-50"}`}>
                <span className={`w-6 text-xs tabular-nums ${i === index ? "font-bold text-forest-800" : "text-muted"}`}>{i === index && playing ? "▶" : i + 1}</span>
                <span className={`flex-1 truncate ${i === index ? "font-semibold text-forest-900" : ""}`}>{t.title}</span>
                {t.durationSeconds > 0 && <span className="text-xs text-muted">{listenTime(t.durationSeconds)}</span>}
              </button>
            </li>
          ))}
        </ol>
      )}
    </main>
  );
}

function Cover({ book }: { book: Book }) {
  return book.coverUrl ? (
    <img src={book.coverUrl} alt="" className="mx-auto aspect-[2/3] w-52 rounded-2xl object-cover shadow-2xl shadow-forest-900/25" />
  ) : (
    <div className="mx-auto grid aspect-[2/3] w-52 place-items-center rounded-2xl bg-forest-800 p-6 text-center font-display text-xl text-white shadow-2xl">{book.title}</div>
  );
}

function IconButton({ label, onClick, disabled, children }: { label: string; onClick: () => void; disabled?: boolean; children: React.ReactNode }) {
  return (
    <button onClick={onClick} disabled={disabled} aria-label={label} className="grid h-11 w-11 place-items-center rounded-full text-forest-800 hover:bg-cream-200 disabled:opacity-30">
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>{children}</svg>
    </button>
  );
}
