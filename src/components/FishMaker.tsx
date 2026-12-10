"use client";

import { useEffect, useRef, useState } from "react";
import { CELL, FISH_SIGNED_EVENT, MESSAGE_MAX, NAME_MAX, PALETTE, SEGMENTS, SPACING, VARIETIES, bodyWidth, defaultColors, clamp01, drawCells, lookFor, paintCell, paintFrom, rasterizeFish, type Cell, type Fish, type FishDesign } from "@/lib/koi";

// Build a koi for the pond: pick a stock variety, or paint the body cell by cell. A still preview fish
// (head right, fins flicking) doubles as the paint canvas.
const FRAME_MS = 1000 / 30;
const LENGTH = (SEGMENTS - 1 + 3.2) * SPACING; // body + tail, at scale 1
const COLOR_NAMES = ["White", "Red", "Orange", "Gold", "Black", "Blue", "Purple", "Green", "Pink"];

export default function FishMaker() {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [mode, setMode] = useState<"variety" | "paint">("variety");
  const [variety, setVariety] = useState(0);
  const [seed, setSeed] = useState(() => Math.random() * 100);
  const [colors, setColors] = useState(() => defaultColors(0));
  const [slot, setSlot] = useState(0);
  const [paint, setPaint] = useState<string | null>(null);
  const [color, setColor] = useState(1);
  const [name, setName] = useState("");
  const [message, setMessage] = useState("");
  const [status, setStatus] = useState<{ error?: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const design: FishDesign = mode === "paint" && paint ? { variety: null, seed: null, colors: null, paint } : { variety, seed, colors, paint: null };
  const designRef = useRef(design);
  designRef.current = design;
  const fishRef = useRef<Fish | null>(null);
  const geoRef = useRef({ headX: 0, cy: 0, scale: 1 });
  const brushRef = useRef<(e: React.PointerEvent) => void>(() => {});

  useEffect(() => {
    if (fishRef.current) Object.assign(fishRef.current, lookFor(design));
  });

  useEffect(() => {
    const wrap = wrapRef.current, canvas = canvasRef.current, ctx = canvas?.getContext("2d");
    if (!wrap || !canvas || !ctx) return;
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let W = 0, H = 0, raf = 0, last = 0;

    const layout = () => {
      W = wrap.clientWidth;
      const scale = Math.min(3, (W - 40) / LENGTH);
      H = Math.ceil((56 * scale) / CELL) * CELL;
      const dpr = window.devicePixelRatio || 1;
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      canvas.style.height = `${H}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const headX = W / 2 + (LENGTH * scale) / 2, cy = H / 2;
      geoRef.current = { headX, cy, scale };
      fishRef.current = {
        spine: Array.from({ length: SEGMENTS }, (_, k) => ({ x: headX - k * SPACING * scale, y: cy })),
        angle: 0, speed: 0, scale, depth: 1, phase: fishRef.current?.phase ?? 0, still: true,
        ...lookFor(designRef.current),
      };
    };
    const draw = (now: number) => {
      raf = requestAnimationFrame(draw);
      if (now - last < FRAME_MS) return;
      last = now;
      const f = fishRef.current!;
      if (!reduceMotion) f.phase += 0.08;
      const cols = Math.ceil(W / CELL), cells = new Map<number, Cell>();
      rasterizeFish(f, cells, cols);
      ctx.clearRect(0, 0, W, H);
      drawCells(ctx, cells, cols);
    };
    layout();
    raf = requestAnimationFrame(draw);
    const ro = new ResizeObserver(layout);
    ro.observe(wrap);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); };
  }, []);

  // Paint the grid cell under the pointer, if it's on the fish.
  brushRef.current = (e) => {
    if (mode !== "paint" || !paint || !(e.buttons & 1)) return;
    const rect = canvasRef.current!.getBoundingClientRect();
    const { headX, cy, scale } = geoRef.current;
    const s = (headX - (e.clientX - rect.left)) / ((SEGMENTS - 1) * SPACING * scale);
    const dy = cy - (e.clientY - rect.top);
    if (s < -0.04 || s > 1.25) return;
    const w = 14 * scale * (s <= 1 ? bodyWidth(clamp01(s)) : 0.9);
    if (Math.abs(dy) > w + CELL / 2) return;
    const i = paintCell(s, dy / w);
    if (paint[i] !== String(color)) setPaint(paint.slice(0, i) + color + paint.slice(i + 1));
  };

  const choose = (next: "variety" | "paint") => {
    if (next === "paint" && !paint) setPaint(paintFrom(design));
    setMode(next);
  };
  const pickVariety = (i: number) => {
    setVariety(i);
    setColors(defaultColors(i));
    setSlot(0);
  };

  const swatches = (selected: number, pick: (i: number) => void) =>
    PALETTE.map((c, i) => (
      <button key={i} type="button" className="swatch" aria-label={COLOR_NAMES[i]} title={COLOR_NAMES[i]} aria-pressed={selected === i} style={{ background: `rgb(${c.join(",")})` }} onClick={() => pick(i)} />
    ));

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setBusy(true);
    setStatus(null);
    try {
      const website = new FormData(e.currentTarget).get("website");
      const res = await fetch("/api/fish", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...design, name, message, website }) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) { setStatus({ error: true, text: data.error ?? "Something went wrong. Try again." }); return; }
      if (data.id) window.dispatchEvent(new CustomEvent(FISH_SIGNED_EVENT, { detail: data }));
      setStatus({ text: "Thanks for signing! Your fish is swimming in the pond now." });
      setName("");
      setMessage("");
    } catch {
      setStatus({ error: true, text: "Couldn’t reach the pond. Try again." });
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className="fish-maker" onSubmit={submit}>
      <div className="maker-tabs" role="group" aria-label="How to make your fish">
        <button type="button" aria-pressed={mode === "variety"} onClick={() => choose("variety")}>Pick a variety</button>
        <button type="button" aria-pressed={mode === "paint"} onClick={() => choose("paint")}>Paint your own</button>
      </div>

      <div ref={wrapRef} className="maker-preview">
        <canvas
          ref={canvasRef}
          className={mode === "paint" ? "is-painting" : undefined}
          aria-label={mode === "paint" ? "Your fish. Drag on it to paint." : "Preview of your fish"}
          onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); brushRef.current(e); }}
          onPointerMove={e => brushRef.current(e)}
        />
      </div>

      {mode === "variety" ? (
        <>
          <div className="maker-options">
            {VARIETIES.map((v, i) => (
              <button key={v.name} type="button" aria-pressed={variety === i} onClick={() => pickVariety(i)}>{v.name}</button>
            ))}
            <button type="button" className="maker-link" onClick={() => setSeed(Math.random() * 100)}>Shuffle spots</button>
          </div>
          {/* Recolor: choose one of the variety's colors, then the palette color to swap in. */}
          <div className="maker-options maker-colors">
            <span>Colors</span>
            {[...colors].map((c, i) => (
              <button key={i} type="button" className="swatch slot" aria-label={`Fish color ${i + 1}: ${COLOR_NAMES[+c]}`} aria-pressed={slot === i} style={{ background: `rgb(${PALETTE[+c].join(",")})` }} onClick={() => setSlot(i)} />
            ))}
            <span className="maker-divider" aria-hidden="true" />
            {swatches(+colors[slot], i => setColors(colors.slice(0, slot) + i + colors.slice(slot + 1)))}
            {colors !== defaultColors(variety) && <button type="button" className="maker-link" onClick={() => setColors(defaultColors(variety))}>Reset colors</button>}
          </div>
        </>
      ) : (
        <div className="maker-options">
          {swatches(color, setColor)}
          <button type="button" className="maker-link" onClick={() => setPaint(String(color).repeat(paint!.length))}>Fill with this color</button>
          <button type="button" className="maker-link" onClick={() => setPaint(paintFrom({ variety, seed, colors, paint: null }))}>Start over from {VARIETIES[variety].name}</button>
        </div>
      )}

      <label className="maker-field">
        <span>Your name</span>
        <input value={name} onChange={e => setName(e.target.value)} maxLength={NAME_MAX} required autoComplete="name" />
      </label>
      <label className="maker-field">
        <span>A short message <em>(optional)</em></span>
        <input value={message} onChange={e => setMessage(e.target.value)} maxLength={MESSAGE_MAX} />
      </label>
      <input className="maker-honeypot" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" />

      <div className="maker-submit">
        <button type="submit" disabled={busy}>{busy ? "Adding…" : "Add my fish"}</button>
        {status && <p role="status" className={status.error ? "maker-error" : undefined}>{status.text}</p>}
      </div>
    </form>
  );
}
