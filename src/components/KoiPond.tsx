"use client";

import { useEffect, useRef } from "react";

// Full-page koi pond: pixel/ASCII koi wander the page; clicking drops food they swim to eat.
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
};
type Food = { x: number; y: number; born: number };
type Ripple = { x: number; y: number; born: number };
type Cell = { color: RGB; alpha: number; glyph?: string };

const WHITE: RGB = [238, 234, 228];
const RED: RGB = [214, 50, 38];
const ORANGE: RGB = [242, 122, 32];
const GOLD: RGB = [240, 188, 62];
const BLACK: RGB = [34, 34, 38];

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

function makeFish(W: number, H: number, i: number): Fish {
  const angle = Math.random() * Math.PI * 2;
  const scale = 0.85 + Math.random() * 0.5;
  const x = Math.random() * W, y = Math.random() * H;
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

export default function KoiPond() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let W = 0, H = 0, cols = 0;
    let fish: Fish[] = [];
    const food: Food[] = [];
    const ripples: Ripple[] = [];
    let raf = 0, last = performance.now();

    const resize = () => {
      W = window.innerWidth;
      H = window.innerHeight;
      const dpr = window.devicePixelRatio || 1;
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      cols = Math.ceil(W / CELL);
      const count = Math.round(Math.min(16, Math.max(6, (W * H) / 90000)));
      while (fish.length < count) fish.push(makeFish(W, H, fish.length));
      fish = fish.slice(0, count).sort((a, b) => a.depth - b.depth);
      draw(performance.now());
    };

    const update = (now: number, dt: number) => {
      for (const f of fish) {
        const head = f.spine[0];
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
        const gap = SPACING * f.scale;
        for (let i = 1; i < f.spine.length; i++) {
          const a = f.spine[i - 1], b = f.spine[i];
          const d = Math.hypot(b.x - a.x, b.y - a.y) || 1;
          b.x = a.x + ((b.x - a.x) / d) * gap;
          b.y = a.y + ((b.y - a.y) / d) * gap;
        }
      }
      for (let i = food.length - 1; i >= 0; i--) if (now - food[i].born > 20000) food.splice(i, 1);
      for (let i = ripples.length - 1; i >= 0; i--) if (now - ripples[i].born > 1200) ripples.splice(i, 1);
    };

    const draw = (now: number) => {
      ctx.clearRect(0, 0, W, H);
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
      for (const f of fish) rasterizeFish(f, cells, cols);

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
      for (let i = 0; i < 4; i++) food.push({ x: e.clientX + (Math.random() - 0.5) * 30, y: e.clientY + (Math.random() - 0.5) * 30, born: now });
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
    };
  }, []);

  return <canvas ref={canvasRef} className="koi-pond" aria-hidden="true" />;
}
