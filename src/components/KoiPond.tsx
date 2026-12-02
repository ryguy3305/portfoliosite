"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { FISH_EVENT, readFishPref } from "@/components/FishToggle";

// Full-page pixel/ASCII pond. Home has koi (click drops food they swim to eat);
// /concerts has jellyfish. Leaving home sets the koi off as fireworks.
const CELL = 9;
const GAP = 1.5;
const FRAME_MS = 1000 / 30;
const SEGMENTS = 13;
const SPACING = 8;
const EDGE_GLYPHS = "#%*+=";

type RGB = [number, number, number];
type Point = { x: number; y: number };
type Fish = {
  spine: Point[];
  angle: number;
  speed: number;
  scale: number;
  seed: number;
  depth: number;
  phase: number;
  pattern: (s: number, side: number, seed: number) => RGB;
  launch?: { start: number; targetY: number };
  exploded?: boolean;
};
type Food = { x: number; y: number; born: number };
type Ripple = { x: number; y: number; born: number };
type Cell = { color: RGB; alpha: number; glyph?: string };
type Jelly = { x: number; y: number; vx: number; r: number; color: RGB; phase: number; speed: number; seed: number; depth: number; tentacles: number; fade: number; leaving?: boolean };
type Mode = "koi" | "jelly";
type Particle = { x: number; y: number; vx: number; vy: number; color: RGB; born: number; life: number; glyph?: string; ox?: number; oy?: number };

const WHITE: RGB = [238, 234, 228];
const RED: RGB = [214, 50, 38];
const ORANGE: RGB = [242, 122, 32];
const GOLD: RGB = [240, 188, 62];
const BLACK: RGB = [34, 34, 38];
const STAGE_LIGHTS: RGB[] = [[80, 220, 255], [255, 80, 200], [120, 255, 140], [255, 230, 120]];
const JELLY_COLORS: RGB[] = [[255, 110, 200], [170, 120, 255], [90, 220, 255], [255, 150, 120], [120, 255, 210]];
const JELLY_GLYPHS = "*+=:";

const modeFor = (path: string): Mode => (path.startsWith("/concerts") ? "jelly" : "koi");
const creatureCount = (W: number, H: number) => Math.round(Math.min(16, Math.max(6, (W * H) / 90000)));

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const mix = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

function hash(x: number, y = 0) {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return n - Math.floor(n);
}

function noise(x: number, y = 0) {
  const ix = Math.floor(x), iy = Math.floor(y);
  const fx = x - ix, fy = y - iy;
  const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
  const top = hash(ix, iy) * (1 - sx) + hash(ix + 1, iy) * sx;
  const bottom = hash(ix, iy + 1) * (1 - sx) + hash(ix + 1, iy + 1) * sx;
  return top * (1 - sy) + bottom * sy;
}

// Koi varieties: color at body position s (0 head → 1 tail) and side (-1..1).
const VARIETIES: Fish["pattern"][] = [
  (s, side, seed) => (noise(s * 5 + seed, side * 1.5 + seed) > 0.5 ? RED : WHITE), // kohaku
  (s, side, seed) => (noise(s * 4 + seed, side * 2) > 0.58 ? BLACK : noise(s * 5 + seed * 2, side * 1.5) > 0.45 ? RED : WHITE), // showa
  (s, side, seed) => (noise(s * 5 + seed, side * 1.5) > 0.5 ? RED : noise(s * 9 + seed, side * 3) > 0.72 ? BLACK : WHITE), // sanke
  (s, side) => (s < 0.16 && Math.abs(side) < 0.55 ? RED : WHITE), // tancho
  (s, side, seed) => mix(ORANGE, GOLD, noise(s * 3 + seed, side)), // orange ogon
  (s, side, seed) => mix(GOLD, WHITE, 0.25 * noise(s * 4 + seed, side)), // yamabuki
];

const bodyWidth = (s: number) => (s < 0.25 ? 0.55 + 0.45 * Math.sin((s / 0.25) * (Math.PI / 2)) : 1 - 0.85 * ((s - 0.25) / 0.75) ** 1.2);

// fromEdge: start just off-screen and swim inward (used when koi return after fireworks).
function makeFish(W: number, H: number, i: number, fromEdge = false): Fish {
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
    pattern: VARIETIES[i % VARIETIES.length],
  };
}

function rasterizeFish(f: Fish, cells: Map<number, Cell>, cols: number) {
  const n = f.spine.length;
  const maxW = 14 * f.scale;
  // Swimming undulation grows toward the tail.
  const pts = f.spine.map((p, i) => {
    const a = i === 0 ? f.angle : Math.atan2(f.spine[i - 1].y - p.y, f.spine[i - 1].x - p.x);
    const wave = Math.sin(f.phase - i * 0.55) * 3.2 * f.scale * (i / n);
    return { x: p.x - Math.sin(a) * wave, y: p.y + Math.cos(a) * wave };
  });
  const tail = pts[n - 1], before = pts[n - 2];
  const tdx = tail.x - before.x, tdy = tail.y - before.y, tlen = Math.hypot(tdx, tdy) || 1;
  const dir = { x: tdx / tlen, y: tdy / tlen };
  const tailLen = 3.2 * SPACING * f.scale;
  const neck = pts[3];
  const finAngle = Math.atan2(pts[2].y - pts[4].y, pts[2].x - pts[4].x);
  const finR = maxW * (0.55 + 0.12 * Math.sin(f.phase * 1.7));

  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const p of pts) { minX = Math.min(minX, p.x); minY = Math.min(minY, p.y); maxX = Math.max(maxX, p.x); maxY = Math.max(maxY, p.y); }
  const pad = tailLen + maxW * 2;
  const c0 = Math.floor((minX - pad) / CELL), c1 = Math.ceil((maxX + pad) / CELL);
  const r0 = Math.floor((minY - pad) / CELL), r1 = Math.ceil((maxY + pad) / CELL);
  const shade = (col: RGB) => mix([11, 12, 14], col, f.depth);

  for (let r = r0; r <= r1; r++) {
    for (let c = c0; c <= c1; c++) {
      if (c < 0 || c >= cols || r < 0) continue;
      const px = (c + 0.5) * CELL, py = (r + 0.5) * CELL;

      // Nearest point on the spine
      let best = Infinity, bestS = 0, bestSide = 0;
      for (let i = 0; i < n - 1; i++) {
        const a = pts[i], b = pts[i + 1];
        const dx = b.x - a.x, dy = b.y - a.y;
        const t = clamp01(((px - a.x) * dx + (py - a.y) * dy) / (dx * dx + dy * dy || 1));
        const qx = a.x + t * dx, qy = a.y + t * dy;
        const d = Math.hypot(px - qx, py - qy);
        if (d < best) { best = d; bestS = (i + t) / (n - 1); bestSide = Math.sign(dx * (py - a.y) - dy * (px - a.x)) * d; }
      }

      const key = r * cols + c;
      const w = maxW * bodyWidth(bestS);
      if (best < w) {
        const color = shade(f.pattern(bestS, bestSide / w, f.seed));
        const edge = best > w - CELL * 0.4;
        cells.set(key, { color, alpha: 1, glyph: edge ? EDGE_GLYPHS[Math.floor(hash(c, r) * EDGE_GLYPHS.length)] : undefined });
        continue;
      }
      if (cells.get(key)?.alpha === 1) continue;

      // Translucent tail fin, fanning and flicking side to side
      const rx = px - tail.x, ry = py - tail.y;
      const along = rx * dir.x + ry * dir.y;
      const lat = dir.x * ry - dir.y * rx - Math.sin(f.phase * 1.2) * along * 0.35;
      if (along > 0 && along < tailLen) {
        const k = along / tailLen;
        const halfW = maxW * (0.15 + 0.75 * k);
        const notch = k > 0.65 && Math.abs(lat) < halfW * 0.35 * ((k - 0.65) / 0.35);
        if (Math.abs(lat) < halfW && !notch) {
          cells.set(key, { color: shade(mix(f.pattern(1, lat / halfW, f.seed), WHITE, 0.3)), alpha: 0.5, glyph: k > 0.6 ? "'" : undefined });
          continue;
        }
      }

      // Pectoral fins just behind the head
      for (const side of [-1, 1]) {
        const fx = neck.x + Math.cos(finAngle + side * 2.1) * maxW * 1.1;
        const fy = neck.y + Math.sin(finAngle + side * 2.1) * maxW * 1.1;
        if (Math.hypot(px - fx, py - fy) < finR) cells.set(key, { color: shade(mix(f.pattern(0.2, side, f.seed), WHITE, 0.35)), alpha: 0.45 });
      }
    }
  }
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
  const setModeRef = useRef<(mode: Mode) => void>(null);
  const pathname = usePathname();
  // null until the saved preference is read, so the pond doesn't flash on for people who turned it off.
  const [enabled, setEnabled] = useState<boolean | null>(null);

  useEffect(() => {
    setEnabled(readFishPref());
    const onChange = (e: Event) => setEnabled((e as CustomEvent<boolean>).detail);
    window.addEventListener(FISH_EVENT, onChange);
    return () => window.removeEventListener(FISH_EVENT, onChange);
  }, []);

  useEffect(() => {
    if (!enabled) return;
    const canvas = canvasRef.current;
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
        while (fish.length < count) fish.push(makeFish(W, H, fish.length));
        fish = fish.slice(0, count).sort((a, b) => a.depth - b.depth);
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
        if (mode === "koi") fish = Array.from({ length: count }, (_, i) => makeFish(W, H, i, true)).sort((a, b) => a.depth - b.depth);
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

      ctx.font = `bold ${CELL + 1}px ui-monospace, Menlo, Consolas, monospace`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      for (const [key, cell] of cells) {
        const c = key % cols, r = Math.floor(key / cols);
        const [cr, cg, cb] = cell.color;
        ctx.fillStyle = `rgba(${cr | 0},${cg | 0},${cb | 0},${cell.alpha})`;
        if (cell.glyph) ctx.fillText(cell.glyph, (c + 0.5) * CELL, (r + 0.5) * CELL);
        else ctx.fillRect(c * CELL + GAP / 2, r * CELL + GAP / 2, CELL - GAP, CELL - GAP);
      }
    };

    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      if (now - last < FRAME_MS) return;
      update(now, Math.min(0.1, (now - last) / 1000));
      last = now;
      draw(now);
    };

    const onClick = (e: MouseEvent) => {
      if ((e.target as Element).closest("a, button, input, textarea, select, summary, [role=button]")) return;
      const now = performance.now();
      ripples.push({ x: e.clientX, y: e.clientY, born: now });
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
        fish = Array.from({ length: count }, (_, i) => makeFish(W, H, i, !reduceMotion)).sort((a, b) => a.depth - b.depth);
      }
      if (reduceMotion) draw(now);
    };

    resize();
    window.addEventListener("resize", resize);
    window.addEventListener("click", onClick);
    if (!reduceMotion) raf = requestAnimationFrame(tick);
    return () => {
      window.removeEventListener("resize", resize);
      window.removeEventListener("click", onClick);
      cancelAnimationFrame(raf);
      setModeRef.current = null;
    };
  }, [enabled]);

  useEffect(() => {
    setModeRef.current?.(modeFor(pathname));
  }, [pathname]);

  return enabled ? <canvas ref={canvasRef} className="koi-pond" aria-hidden="true" /> : null;
}
