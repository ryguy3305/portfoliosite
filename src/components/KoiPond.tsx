"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { FISH_EVENT, readFishPref } from "@/components/FishToggle";
import { CELL, FISH_SIGNED_EVENT, SEGMENTS, SPACING, VARIETIES, WHITE, drawCells, hash, lookFor, mix, noise, rasterizeFish, type Cell, type Fish, type RGB, type SignedFish } from "@/lib/koi";

// Full-page pixel/ASCII pond. Home has koi (click drops food they swim to eat);
// /concerts has jellyfish. Leaving home sets the koi off as fireworks.
// Koi are drawn from fish visitors signed on /sign; hovering or tapping one shows who signed it.
const FRAME_MS = 1000 / 30;

type Food = { x: number; y: number; born: number };
type Ripple = { x: number; y: number; born: number };
type Jelly = { x: number; y: number; vx: number; r: number; color: RGB; phase: number; speed: number; seed: number; depth: number; tentacles: number; fade: number; leaving?: boolean };
type Mode = "koi" | "jelly";
type Particle = { x: number; y: number; vx: number; vy: number; color: RGB; born: number; life: number; glyph?: string; ox?: number; oy?: number };

const STAGE_LIGHTS: RGB[] = [[80, 220, 255], [255, 80, 200], [120, 255, 140], [255, 230, 120]];
const JELLY_COLORS: RGB[] = [[255, 110, 200], [170, 120, 255], [90, 220, 255], [255, 150, 120], [120, 255, 210]];
const JELLY_GLYPHS = "*+=:";

const modeFor = (path: string): Mode => (path.startsWith("/concerts") ? "jelly" : "koi");
export const creatureCount = (W: number, H: number) => Math.round(Math.min(16, Math.max(6, (W * H) / 90000)));

// fromEdge: start just off-screen and swim inward (used when koi return after fireworks).
// signed: the visitor-made fish to draw; without one it's one of the stock varieties.
export function makeFish(W: number, H: number, i: number, fromEdge = false, signed?: SignedFish): Fish {
  const scale = 0.85 + Math.random() * 0.5;
  let x = Math.random() * W, y = Math.random() * H;
  if (fromEdge) {
    if (Math.random() < 0.5) x = Math.random() < 0.5 ? -40 : W + 40;
    else y = Math.random() < 0.5 ? -40 : H + 40;
  }
  const angle = fromEdge ? Math.atan2(H / 2 - y, W / 2 - x) + (Math.random() - 0.5) : Math.random() * Math.PI * 2;
  const spine = Array.from({ length: SEGMENTS }, (_, k) => ({
    x: x - Math.cos(angle) * k * SPACING * scale,
    y: y - Math.sin(angle) * k * SPACING * scale,
  }));
  return {
    spine,
    angle,
    speed: 22 + Math.random() * 20,
    scale,
    seed: Math.random() * 100,
    depth: 0.55 + Math.random() * 0.45,
    phase: Math.random() * 10,
    pattern: lookFor({ variety: i % VARIETIES.length, seed: 0, colors: null, paint: null }).pattern,
    ...(signed && { ...lookFor(signed), signer: { name: signed.name, message: signed.message } }),
  };
}

// fadeIn: start invisible and glow in place (used when jellies replace the koi).
function makeJelly(W: number, H: number, i: number, fadeIn = false): Jelly {
  return {
    x: Math.random() * W,
    y: Math.random() * H,
    vx: 0,
    r: 26 + Math.random() * 16,
    color: JELLY_COLORS[i % JELLY_COLORS.length],
    phase: Math.random() * 10,
    speed: 0.9 + Math.random() * 0.6,
    seed: Math.random() * 100,
    depth: 0.75 + Math.random() * 0.25,
    tentacles: 4 + Math.floor(Math.random() * 3),
    fade: fadeIn ? 0 : 1,
  };
}

function rasterizeJelly(j: Jelly, cells: Map<number, Cell>, cols: number) {
  const pulse = 0.5 + 0.5 * Math.sin(j.phase);
  const rx = j.r * (1 - 0.18 * pulse), ry = j.r * 1.05 * (1 + 0.15 * pulse);
  const col = mix([11, 12, 14], j.color, j.depth);
  const alpha = 0.95 * j.fade;
  const put = (px: number, py: number, cell: Cell) => {
    const c = Math.floor(px / CELL), r = Math.floor(py / CELL);
    if (c >= 0 && c < cols && r >= 0) cells.set(r * cols + c, cell);
  };

  // Trailing tentacles, swaying more toward their tips
  for (let k = 0; k < j.tentacles; k++) {
    const ox = j.x + rx * 0.85 * ((k / (j.tentacles - 1)) * 2 - 1);
    const len = j.r * (2.6 + hash(k, j.seed) * 1.2);
    for (let d = 0; d < len; d += CELL * 0.7) {
      const sway = Math.sin(j.phase * 0.9 - d * 0.08 + k) * d * 0.12;
      put(ox + sway, j.y + ry * 0.15 + d, { color: mix(col, WHITE, 0.2), alpha: alpha * 0.7 * (1 - d / len), glyph: d / len > 0.5 ? "." : ":" });
    }
  }
  // Frilly oral arms under the middle of the bell
  for (const side of [-1, 1]) {
    const len = j.r * 1.4;
    for (let d = 0; d < len; d += CELL * 0.6) {
      put(j.x + side * rx * 0.18 + Math.sin(j.phase * 0.7 - d * 0.12 + side) * 4, j.y + ry * 0.1 + d, { color: mix(col, WHITE, 0.35), alpha: alpha * 0.9 * (1 - d / len), glyph: "%" });
    }
  }
  // Bell: a dome with a wavy rim and faint radial ribs
  const c0 = Math.floor((j.x - rx) / CELL), c1 = Math.ceil((j.x + rx) / CELL);
  const r0 = Math.floor((j.y - ry) / CELL), r1 = Math.ceil((j.y + ry * 0.4) / CELL);
  for (let r = r0; r <= r1; r++) {
    for (let c = c0; c <= c1; c++) {
      if (c < 0 || c >= cols || r < 0) continue;
      const dx = ((c + 0.5) * CELL - j.x) / rx, dy = ((r + 0.5) * CELL - j.y) / ry;
      const rim = 0.25 + 0.08 * Math.sin(dx * 9 + j.phase * 2);
      const radial = Math.hypot(dx, Math.min(dy, 0));
      if (dy > rim || radial > 1) continue;
      const rib = Math.abs(Math.sin(Math.atan2(dy, dx) * 4)) < 0.25;
      const edge = radial > 0.8 || dy > rim - 0.15;
      cells.set(r * cols + c, {
        color: mix(col, WHITE, (rib ? 0.3 : 0) + (1 - radial) * 0.25),
        alpha: alpha * (edge ? 0.8 : 0.75 + 0.25 * (1 - radial)),
        glyph: edge ? JELLY_GLYPHS[Math.floor(hash(c, r) * JELLY_GLYPHS.length)] : undefined,
      });
    }
  }
}

export default function KoiPond() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const labelRef = useRef<HTMLDivElement>(null);
  const setModeRef = useRef<(mode: Mode) => void>(null);
  const pathname = usePathname();
  const covered = pathname === "/"; // the start page has its own pond
  // null until the saved preference is read, so the pond doesn't flash on for people who turned it off.
  const [enabled, setEnabled] = useState<boolean | null>(null);
  // Signed fish for this visit (random, from /api/fish); null until loaded so stock koi don't swap out mid-swim.
  const [pool, setPool] = useState<SignedFish[] | null>(null);

  useEffect(() => {
    setEnabled(readFishPref());
    fetch("/api/fish").then(r => (r.ok ? r.json() : [])).catch(() => []).then(setPool);
    const onChange = (e: Event) => setEnabled((e as CustomEvent<boolean>).detail);
    window.addEventListener(FISH_EVENT, onChange);
    return () => window.removeEventListener(FISH_EVENT, onChange);
  }, []);

  useEffect(() => {
    if (!enabled || !pool || covered) return;
    const signed = [...pool];
    const canvas = canvasRef.current;
    const label = labelRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let W = 0, H = 0, cols = 0;
    let mode = modeFor(window.location.pathname);
    let fish: Fish[] = [];
    let jellies: Jelly[] = [];
    const food: Food[] = [];
    const ripples: Ripple[] = [];
    const particles: Particle[] = [];
    let respawnAt = 0;
    let raf = 0, last = performance.now();
    let pointer: { x: number; y: number } | null = null;
    // Only signed fish swim here, so an unsigned pond is empty.
    const koiCount = () => Math.min(creatureCount(W, H), signed.length);

    const resize = () => {
      W = window.innerWidth;
      H = window.innerHeight;
      const dpr = window.devicePixelRatio || 1;
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      cols = Math.ceil(W / CELL);
      const count = creatureCount(W, H);
      if (mode === "koi") {
        while (fish.length < koiCount()) fish.push(makeFish(W, H, fish.length, false, signed[fish.length]));
        fish = fish.slice(0, koiCount()).sort((a, b) => a.depth - b.depth);
      } else if (!respawnAt && !fish.length) {
        while (jellies.length < count) jellies.push(makeJelly(W, H, jellies.length));
      }
      draw(performance.now());
    };

    const follow = (f: Fish) => {
      const gap = SPACING * f.scale;
      for (let i = 1; i < f.spine.length; i++) {
        const a = f.spine[i - 1], b = f.spine[i];
        const d = Math.hypot(b.x - a.x, b.y - a.y) || 1;
        b.x = a.x + ((b.x - a.x) / d) * gap;
        b.y = a.y + ((b.y - a.y) / d) * gap;
      }
    };

    // Burst a koi into a firework: an even outer shell in its own colors and an inner ring of stage light.
    const explode = (f: Fish, now: number) => {
      const { x: cx, y: cy } = f.spine[0];
      const shell = mix(f.pattern(0.5, 0, f.seed), WHITE, 0.25);
      const inner = STAGE_LIGHTS[Math.floor(Math.random() * STAGE_LIGHTS.length)];
      const size = 0.8 + Math.random() * 0.5;
      const spin = Math.random() * Math.PI;
      for (let i = 0; i < 28; i++) {
        const a = spin + (i / 28) * Math.PI * 2 + (Math.random() - 0.5) * 0.12;
        const sp = 230 * size * (0.7 + Math.random() * 0.35);
        particles.push({ x: cx, y: cy, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, color: shell, born: now, life: 1500 + Math.random() * 500, ox: cx, oy: cy });
      }
      for (let i = 0; i < 14; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = 70 * size + Math.random() * 60;
        particles.push({ x: cx, y: cy, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, color: inner, born: now, life: 1000 + Math.random() * 400, ox: cx, oy: cy });
      }
      for (const [dx, dy] of [[0, 0], [CELL, 0], [-CELL, 0], [0, CELL], [0, -CELL]]) {
        particles.push({ x: cx + dx, y: cy + dy, vx: 0, vy: 0, color: [255, 255, 255], born: now, life: 180 });
      }
      f.exploded = true;
    };

    const launchAll = (now: number) => {
      if (fish.some(f => f.launch)) return;
      for (const f of fish) {
        const y = f.spine[0].y;
        f.launch = { start: now + Math.random() * 700, targetY: Math.max(H * 0.08, Math.min(y - 60, H * (0.12 + Math.random() * 0.35))) };
      }
    };

    const update = (now: number, dt: number) => {
      for (const f of fish) {
        const head = f.spine[0];
        if (f.launch && now >= f.launch.start) {
          // Rocket straight up with a sparkling trail, then burst.
          const diff = Math.atan2(Math.sin(-Math.PI / 2 - f.angle), Math.cos(-Math.PI / 2 - f.angle));
          f.angle += Math.max(-8 * dt, Math.min(8 * dt, diff));
          head.x += Math.cos(f.angle) * 420 * dt;
          head.y += Math.sin(f.angle) * 420 * dt;
          f.phase += dt * 30;
          follow(f);
          const tail = f.spine[f.spine.length - 1];
          particles.push({ x: tail.x + (Math.random() - 0.5) * 8, y: tail.y, vx: (Math.random() - 0.5) * 30, vy: 20 + Math.random() * 40, color: [255, 214, 140], born: now, life: 500, glyph: Math.random() < 0.5 ? "'" : "*" });
          if (head.y <= f.launch.targetY || now - f.launch.start > 1500) explode(f, now);
          continue;
        }
        let target: number | null = null;
        let nearest: Food | null = null, nearestD = 700;
        for (const p of food) {
          const d = Math.hypot(p.x - head.x, p.y - head.y);
          if (d < nearestD) { nearest = p; nearestD = d; }
        }
        if (nearest) {
          target = Math.atan2(nearest.y - head.y, nearest.x - head.x);
          if (nearestD < 10 * f.scale) food.splice(food.indexOf(nearest), 1);
        } else if (head.x < -60 || head.x > W + 60 || head.y < -60 || head.y > H + 60) {
          target = Math.atan2(H / 2 - head.y, W / 2 - head.x);
        }
        if (target === null) {
          f.angle += (noise(now / 4000 + f.seed, f.seed) - 0.5) * 2.4 * dt;
        } else {
          const diff = Math.atan2(Math.sin(target - f.angle), Math.cos(target - f.angle));
          const rate = nearest ? 3 : 1.4;
          f.angle += Math.max(-rate * dt, Math.min(rate * dt, diff));
        }
        const speed = f.speed * (nearest ? 1.8 : 1);
        head.x += Math.cos(f.angle) * speed * dt;
        head.y += Math.sin(f.angle) * speed * dt;
        f.phase += dt * (2 + speed / 12);
        follow(f);
      }
      if (fish.some(f => f.exploded)) {
        fish = fish.filter(f => !f.exploded);
        if (fish.length === 0) respawnAt = now + 2500;
      }
      if (respawnAt && now >= respawnAt) {
        respawnAt = 0;
        const count = creatureCount(W, H);
        if (mode === "koi") fish = Array.from({ length: koiCount() }, (_, i) => makeFish(W, H, i, true, signed[i])).sort((a, b) => a.depth - b.depth);
        else jellies = Array.from({ length: count }, (_, i) => makeJelly(W, H, i, true));
      }
      for (const j of jellies) {
        // Each pulse of the bell pushes it upward; it coasts between pulses.
        j.phase += dt * 2.2 * j.speed;
        j.y -= (10 + 60 * Math.max(0, Math.sin(j.phase))) * dt * (j.r / 25);
        j.x += (j.vx + (noise(now / 5000 + j.seed, j.seed) - 0.5) * 16) * dt;
        j.vx *= 1 - 1.5 * dt;
        if (j.leaving) j.fade -= dt * 0.8;
        else if (j.fade < 1) j.fade = Math.min(1, j.fade + dt * 0.7);
        if (j.y < -j.r * 5 && !j.leaving) { j.y = H + j.r * 2 + Math.random() * 60; j.x = Math.random() * W; }
      }
      jellies = jellies.filter(j => j.fade > 0 && j.y > -j.r * 5);
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        if (now - p.born > p.life) { particles.splice(i, 1); continue; }
        p.vx *= 1 - 1.6 * dt;
        p.vy = p.vy * (1 - 1.6 * dt) + 70 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
      }
      for (let i = food.length - 1; i >= 0; i--) if (now - food[i].born > 20000) food.splice(i, 1);
      for (let i = ripples.length - 1; i >= 0; i--) if (now - ripples[i].born > 1200) ripples.splice(i, 1);
    };

    const draw = (now: number) => {
      ctx.clearRect(0, 0, W, H);
      // Lift the canvas above the page while fireworks are going so bursts show over photos.
      const showing = particles.length > 0 || fish.some(f => f.launch);
      if (showing !== (canvas.style.zIndex === "2")) canvas.style.zIndex = showing ? "2" : "";
      const cells = new Map<number, Cell>();

      for (const rp of ripples) {
        const age = (now - rp.born) / 1200;
        const radius = 8 + age * 70;
        for (let a = 0; a < Math.PI * 2; a += CELL / radius / 1.5) {
          const c = Math.floor((rp.x + Math.cos(a) * radius) / CELL), r = Math.floor((rp.y + Math.sin(a) * radius) / CELL);
          if (c >= 0 && c < cols && r >= 0) cells.set(r * cols + c, { color: [120, 140, 150], alpha: 0.5 * (1 - age), glyph: "." });
        }
      }
      for (const p of food) {
        const c = Math.floor(p.x / CELL), r = Math.floor(p.y / CELL);
        cells.set(r * cols + c, { color: [226, 192, 112], alpha: 1 - (now - p.born) / 20000, glyph: "o" });
      }
      for (const j of jellies) rasterizeJelly(j, cells, cols);
      for (const f of fish) rasterizeFish(f, cells, cols);
      const putSpark = (x: number, y: number, cell: Cell) => {
        const c = Math.floor(x / CELL), r = Math.floor(y / CELL);
        if (c < 0 || c >= cols || r < 0) return;
        const key = r * cols + c;
        if ((cells.get(key)?.alpha ?? 0) < cell.alpha) cells.set(key, cell);
      };
      for (const p of particles) {
        const age = (now - p.born) / p.life;
        const fade = (1 - age) ** 1.2;
        if (p.ox === undefined || p.oy === undefined) {
          const twinkle = p.glyph ? 0.65 + 0.35 * Math.sin(now / 60 + p.x) : 1;
          putSpark(p.x, p.y, { color: p.color, alpha: fade * twinkle, glyph: p.glyph });
          continue;
        }
        // Streaking spark: bright head, a fading tail behind it, crackling as it burns out.
        const crackle = age > 0.7 ? (Math.sin(now / 40 + p.x * 3) > 0 ? 1 : 0.3) : 1;
        putSpark(p.x, p.y, { color: mix(p.color, WHITE, 0.3), alpha: fade * crackle, glyph: age > 0.7 ? "*" : undefined });
        // Tail runs back toward the burst center (shortening as it burns), so bursts read as radiating spokes.
        const dx = p.x - p.ox, dy = p.y - p.oy;
        const steps = Math.min(7, Math.floor((Math.hypot(dx, dy) * 0.6 * (1 - age)) / CELL));
        for (let k = 1; k <= steps; k++) {
          const t = (k * CELL) / (Math.hypot(dx, dy) || 1);
          putSpark(p.x - dx * t, p.y - dy * t, { color: p.color, alpha: fade * (1 - k / (steps + 1)) * 0.85, glyph: k > steps / 2 ? "." : undefined });
        }
      }

      drawCells(ctx, cells, cols);
    };

    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      if (now - last < FRAME_MS) return;
      update(now, Math.min(0.1, (now - last) / 1000));
      last = now;
      draw(now);
      updateLabel();
    };

    // Name tag for the signed koi under the pointer (topmost first).
    const updateLabel = () => {
      if (!label) return;
      const hit = pointer && mode === "koi" && [...fish].reverse().find(f => f.signer && !f.launch && f.spine.some(p => Math.hypot(p.x - pointer!.x, p.y - pointer!.y) < 14 * f.scale));
      if (!hit || !hit.signer) { label.hidden = true; return; }
      label.hidden = false;
      (label.firstChild as HTMLElement).textContent = hit.signer.name;
      (label.lastChild as HTMLElement).textContent = hit.signer.message ?? "";
      label.style.left = `${Math.min(pointer!.x + 14, W - label.offsetWidth - 8)}px`;
      label.style.top = `${pointer!.y + 16}px`;
    };
    const onPointerMove = (e: PointerEvent) => { pointer = { x: e.clientX, y: e.clientY }; updateLabel(); };
    const onPointerLeave = () => { pointer = null; updateLabel(); };

    // A freshly signed fish swims in from the edge, taking the place of a stock koi if the pond is full.
    const onSigned = (e: Event) => {
      const s = (e as CustomEvent<SignedFish>).detail;
      signed.unshift(s);
      if (mode !== "koi") return;
      const f = makeFish(W, H, 0, !reduceMotion, s);
      f.depth = 1;
      const stock = fish.findIndex(x => !x.signer && !x.launch);
      if (fish.length >= creatureCount(W, H) && stock >= 0) fish.splice(stock, 1);
      fish.push(f);
      if (reduceMotion) draw(performance.now());
    };

    const onClick = (e: MouseEvent) => {
      if ((e.target as Element).closest("a, button, input, textarea, select, summary, [role=button]")) return;
      const now = performance.now();
      ripples.push({ x: e.clientX, y: e.clientY, born: now });
      pointer = { x: e.clientX, y: e.clientY };
      updateLabel();
      if (mode === "koi") {
        for (let i = 0; i < 4; i++) food.push({ x: e.clientX + (Math.random() - 0.5) * 30, y: e.clientY + (Math.random() - 0.5) * 30, born: now });
      } else {
        // Jellies don't eat; nearby ones get nudged away and pulse faster.
        for (const j of jellies) {
          const dx = j.x - e.clientX, dy = j.y - e.clientY, d = Math.hypot(dx, dy) || 1;
          if (d < 160) { j.vx += (dx / d) * 90; j.phase += 1.5; }
        }
      }
      if (reduceMotion) draw(now);
    };

    // Swap creatures when the page changes: koi burst into fireworks before jellies rise; jellies drift off as koi return.
    setModeRef.current = (next: Mode) => {
      if (next === mode) return;
      mode = next;
      const now = performance.now();
      const count = creatureCount(W, H);
      food.length = 0;
      if (next === "jelly") {
        if (reduceMotion || !fish.length) {
          fish = [];
          respawnAt = 0;
          jellies = Array.from({ length: count }, (_, i) => makeJelly(W, H, i, !reduceMotion));
        } else launchAll(now);
      } else {
        respawnAt = 0;
        if (reduceMotion) jellies = [];
        for (const j of jellies) j.leaving = true;
        fish = Array.from({ length: koiCount() }, (_, i) => makeFish(W, H, i, !reduceMotion, signed[i])).sort((a, b) => a.depth - b.depth);
      }
      if (reduceMotion) draw(now);
    };

    resize();
    window.addEventListener("resize", resize);
    window.addEventListener("click", onClick);
    window.addEventListener("pointermove", onPointerMove);
    document.documentElement.addEventListener("pointerleave", onPointerLeave);
    window.addEventListener(FISH_SIGNED_EVENT, onSigned);
    if (!reduceMotion) raf = requestAnimationFrame(tick);
    return () => {
      window.removeEventListener("resize", resize);
      window.removeEventListener("click", onClick);
      window.removeEventListener("pointermove", onPointerMove);
      document.documentElement.removeEventListener("pointerleave", onPointerLeave);
      window.removeEventListener(FISH_SIGNED_EVENT, onSigned);
      cancelAnimationFrame(raf);
      setModeRef.current = null;
    };
  }, [enabled, pool, covered]);

  useEffect(() => {
    setModeRef.current?.(modeFor(pathname));
  }, [pathname]);

  if (!enabled || !pool || covered) return null;
  return (
    <>
      <canvas ref={canvasRef} className="koi-pond" aria-hidden="true" />
      <div ref={labelRef} className="koi-label" hidden><strong /><span /></div>
    </>
  );
}
