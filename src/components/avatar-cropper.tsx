"use client";

/* eslint-disable @next/next/no-img-element -- a local preview of the chosen photo */
import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";

const VIEW = 280; // crop circle size on screen, px
const OUT = 512; // exported square, px
const MAX_ZOOM = 4;

type Pt = { x: number; y: number };

/**
 * Lets the reader position a photo inside the profile circle before upload:
 * drag to move, pinch / scroll / slider to zoom, rotate in 90° steps.
 * Calls onDone with a 512×512 JPEG.
 */
export function AvatarCropper({ file, onCancel, onDone }: { file: File; onCancel: () => void; onDone: (b: Blob) => void }) {
  const [src, setSrc] = useState<string | null>(null);
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  const [zoom, setZoom] = useState(1);
  const [rot, setRot] = useState(0); // degrees: 0, 90, 180, 270
  const [off, setOff] = useState<Pt>({ x: 0, y: 0 });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const imgRef = useRef<HTMLImageElement>(null);
  const pointers = useRef(new Map<number, Pt>());
  const gesture = useRef<{ start: Pt; off: Pt; dist: number; zoom: number } | null>(null);

  useEffect(() => {
    const url = URL.createObjectURL(file);
    // Object URL for the chosen file (external resource).
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSrc(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  // Close on Escape.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onCancel();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onCancel]);

  const sideways = rot % 180 !== 0;
  const w = size ? (sideways ? size.h : size.w) : 1;
  const h = size ? (sideways ? size.w : size.h) : 1;
  const base = VIEW / Math.min(w, h); // "cover" the circle at zoom 1
  const scale = base * zoom;

  // Keep the photo covering the whole circle.
  const clamp = (p: Pt, z = zoom): Pt => {
    const mx = Math.max(0, (w * base * z - VIEW) / 2);
    const my = Math.max(0, (h * base * z - VIEW) / 2);
    return { x: Math.min(mx, Math.max(-mx, p.x)), y: Math.min(my, Math.max(-my, p.y)) };
  };

  const setZoomClamped = (z: number) => {
    const nz = Math.min(MAX_ZOOM, Math.max(1, z));
    setZoom(nz);
    setOff((o) => clamp(o, nz));
  };

  function down(e: ReactPointerEvent) {
    e.currentTarget.setPointerCapture(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const pts = [...pointers.current.values()];
    gesture.current = {
      start: pts[0]!,
      off,
      dist: pts.length > 1 ? Math.hypot(pts[0]!.x - pts[1]!.x, pts[0]!.y - pts[1]!.y) : 0,
      zoom,
    };
  }

  function move(e: ReactPointerEvent) {
    if (!pointers.current.has(e.pointerId) || !gesture.current) return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const pts = [...pointers.current.values()];
    const g = gesture.current;
    if (pts.length > 1 && g.dist > 0) {
      setZoomClamped(g.zoom * (Math.hypot(pts[0]!.x - pts[1]!.x, pts[0]!.y - pts[1]!.y) / g.dist));
    } else {
      setOff(clamp({ x: g.off.x + (pts[0]!.x - g.start.x), y: g.off.y + (pts[0]!.y - g.start.y) }));
    }
  }

  function up(e: ReactPointerEvent) {
    pointers.current.delete(e.pointerId);
    const pts = [...pointers.current.values()];
    gesture.current = pts.length ? { start: pts[0]!, off, dist: 0, zoom } : null;
  }

  function rotate() {
    setRot((r) => (r + 90) % 360);
    setOff({ x: 0, y: 0 });
  }

  async function save() {
    const img = imgRef.current;
    if (!img || !size) return;
    setBusy(true);
    setError(null);
    try {
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = OUT;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Your browser can't edit pictures.");
      const k = OUT / VIEW;
      ctx.fillStyle = "#fff";
      ctx.fillRect(0, 0, OUT, OUT);
      ctx.translate(OUT / 2 + off.x * k, OUT / 2 + off.y * k);
      ctx.rotate((rot * Math.PI) / 180);
      ctx.scale(scale * k, scale * k);
      ctx.drawImage(img, -size.w / 2, -size.h / 2);
      const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, "image/jpeg", 0.9));
      if (!blob) throw new Error("That picture could not be prepared.");
      onDone(blob);
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-[70] flex items-end justify-center sm:items-center" role="dialog" aria-modal="true" aria-label="Adjust your picture">
      <button className="absolute inset-0 bg-forest-950/70" onClick={onCancel} aria-label="Cancel" />
      <div className="relative w-full max-w-sm rounded-t-3xl bg-cream-50 p-5 shadow-2xl sm:rounded-3xl">
        <p className="text-center text-lg font-bold text-forest-800">Adjust your picture</p>
        <p className="mt-1 text-center text-xs text-muted">Drag to move · pinch or use the slider to zoom</p>

        <div
          className="relative mx-auto mt-4 touch-none select-none overflow-hidden rounded-2xl bg-forest-950"
          style={{ width: VIEW, height: VIEW, cursor: "grab" }}
          onPointerDown={down}
          onPointerMove={move}
          onPointerUp={up}
          onPointerCancel={up}
          onWheel={(e) => setZoomClamped(zoom * (e.deltaY < 0 ? 1.08 : 1 / 1.08))}
        >
          {src && (
            <img
              ref={imgRef}
              src={src}
              alt=""
              draggable={false}
              onLoad={(e) => setSize({ w: e.currentTarget.naturalWidth, h: e.currentTarget.naturalHeight })}
              onError={() => setError("That file isn't a picture we can open.")}
              className="pointer-events-none absolute left-1/2 top-1/2 max-w-none"
              style={{
                width: size?.w,
                height: size?.h,
                transform: `translate(-50%, -50%) translate(${off.x}px, ${off.y}px) rotate(${rot}deg) scale(${scale})`,
                opacity: size ? 1 : 0,
              }}
            />
          )}
          {/* Dim everything outside the circle. */}
          <div className="pointer-events-none absolute inset-0 rounded-full shadow-[0_0_0_9999px_rgba(5,46,37,0.55)] ring-2 ring-white/80" />
        </div>

        <div className="mt-4 flex items-center gap-3">
          <span className="text-sm text-muted" aria-hidden>−</span>
          <input
            type="range"
            min={1}
            max={MAX_ZOOM}
            step={0.01}
            value={zoom}
            onChange={(e) => setZoomClamped(Number(e.target.value))}
            aria-label="Zoom"
            className="flex-1 accent-forest-700"
          />
          <span className="text-sm text-muted" aria-hidden>+</span>
          <button type="button" onClick={rotate} className="grid h-9 w-9 place-items-center rounded-full border border-cream-300 bg-white text-forest-800" aria-label="Rotate">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
              <path d="M20 11a8 8 0 1 0-2.3 5.7M20 4v7h-7" />
            </svg>
          </button>
        </div>

        {error && <p role="alert" className="mt-3 rounded-xl bg-red-50 px-3 py-2 text-center text-sm text-red-700">{error}</p>}
        <div className="mt-5 flex gap-2">
          <button type="button" onClick={onCancel} className="btn-outline flex-1">Cancel</button>
          <button type="button" onClick={save} disabled={busy || !size} className="btn-primary flex-1">{busy ? "Saving…" : "Save picture"}</button>
        </div>
      </div>
    </div>
  );
}
