// Koi drawing shared by the pond background and the fish maker on /sign.
export const CELL = 9;
export const GAP = 1.5;
export const SEGMENTS = 13;
export const SPACING = 8;
const EDGE_GLYPHS = "#%*+=";

export type RGB = [number, number, number];
type Point = { x: number; y: number };
export type Fish = {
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
  still?: boolean;
  signer?: { name: string; message: string | null };
};
export type Cell = { color: RGB; alpha: number; glyph?: string };

export const WHITE: RGB = [238, 234, 228];
const RED: RGB = [214, 50, 38];
const ORANGE: RGB = [242, 122, 32];
const GOLD: RGB = [240, 188, 62];
const BLACK: RGB = [34, 34, 38];

export const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
export const mix = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

export function hash(x: number, y = 0) {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return n - Math.floor(n);
}

export function noise(x: number, y = 0) {
  const ix = Math.floor(x), iy = Math.floor(y);
  const fx = x - ix, fy = y - iy;
  const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
  const top = hash(ix, iy) * (1 - sx) + hash(ix + 1, iy) * sx;
  const bottom = hash(ix, iy + 1) * (1 - sx) + hash(ix + 1, iy + 1) * sx;
  return top * (1 - sy) + bottom * sy;
}

// Colors visitors can use, by index; designs store them as digits.
export const PALETTE: RGB[] = [WHITE, RED, ORANGE, GOLD, BLACK, [70, 120, 210], [150, 95, 210], [70, 170, 110], [240, 140, 175]];

// Koi varieties: color at body position s (0 head → 1 tail) and side (-1..1), drawn from c,
// the variety's colors (its PALETTE defaults unless the visitor recolored it).
type Variety = { name: string; colors: number[]; pattern: (s: number, side: number, seed: number, c: RGB[]) => RGB };
export const VARIETIES: Variety[] = [
  { name: "Kohaku", colors: [1, 0], pattern: (s, side, seed, [spot, base]) => (noise(s * 5 + seed, side * 1.5 + seed) > 0.5 ? spot : base) },
  { name: "Showa", colors: [4, 1, 0], pattern: (s, side, seed, [ink, spot, base]) => (noise(s * 4 + seed, side * 2) > 0.58 ? ink : noise(s * 5 + seed * 2, side * 1.5) > 0.45 ? spot : base) },
  { name: "Sanke", colors: [1, 4, 0], pattern: (s, side, seed, [spot, ink, base]) => (noise(s * 5 + seed, side * 1.5) > 0.5 ? spot : noise(s * 9 + seed, side * 3) > 0.72 ? ink : base) },
  { name: "Tancho", colors: [1, 0], pattern: (s, side, _seed, [spot, base]) => (s < 0.16 && Math.abs(side) < 0.55 ? spot : base) },
  { name: "Ogon", colors: [2, 3], pattern: (s, side, seed, [a, b]) => mix(a, b, noise(s * 3 + seed, side)) },
  { name: "Yamabuki", colors: [3, 0], pattern: (s, side, seed, [a, b]) => mix(a, b, 0.25 * noise(s * 4 + seed, side)) },
];
export const defaultColors = (variety: number) => VARIETIES[variety].colors.join("");

// Painted koi: a PAINT_ROWS × PAINT_COLS grid over (side, s), each cell one PALETTE index digit.
export const PAINT_COLS = 16;
export const PAINT_ROWS = 6;
export const paintCell = (s: number, side: number) =>
  Math.min(PAINT_ROWS - 1, Math.floor(clamp01((side + 1) / 2) * PAINT_ROWS)) * PAINT_COLS + Math.min(PAINT_COLS - 1, Math.floor(clamp01(s) * PAINT_COLS));
const paintPattern = (paint: string): Fish["pattern"] => (s, side) => PALETTE[+paint[paintCell(s, side)]] ?? WHITE;

// Sample a variety into a paint grid, snapping to the nearest palette color, so painting can start from it.
export function paintFrom(d: FishDesign) {
  const { pattern, seed } = lookFor(d);
  let out = "";
  for (let r = 0; r < PAINT_ROWS; r++) {
    for (let c = 0; c < PAINT_COLS; c++) {
      const col = pattern((c + 0.5) / PAINT_COLS, ((r + 0.5) / PAINT_ROWS) * 2 - 1, seed);
      let best = 0, bestD = Infinity;
      PALETTE.forEach((p, i) => {
        const d = (p[0] - col[0]) ** 2 + (p[1] - col[1]) ** 2 + (p[2] - col[2]) ** 2;
        if (d < bestD) { best = i; bestD = d; }
      });
      out += best;
    }
  }
  return out;
}

export const NAME_MAX = 24;
export const MESSAGE_MAX = 80;

// Either a variety (with its seed and colors, one PALETTE digit per variety color) or a paint grid.
export type FishDesign = { variety: number | null; seed: number | null; colors: string | null; paint: string | null };
export type SignedFish = FishDesign & { id: number; name: string; message: string | null; created_at: string | Date };
// Fired on window with a SignedFish once someone signs, so the pond and guestbook pick it up.
export const FISH_SIGNED_EVENT = "fish-signed";

export function lookFor(d: FishDesign): Pick<Fish, "pattern" | "seed"> {
  if (d.paint) return { pattern: paintPattern(d.paint), seed: 0 };
  const v = VARIETIES[d.variety ?? 0] ?? VARIETIES[0];
  const colors = v.colors.map((def, i) => PALETTE[+(d.colors?.[i] ?? def)] ?? PALETTE[def]);
  return { pattern: (s, side, seed) => v.pattern(s, side, seed, colors), seed: d.seed ?? 0 };
}

export const bodyWidth = (s: number) => (s < 0.25 ? 0.55 + 0.45 * Math.sin((s / 0.25) * (Math.PI / 2)) : 1 - 0.85 * ((s - 0.25) / 0.75) ** 1.2);

export function rasterizeFish(f: Fish, cells: Map<number, Cell>, cols: number) {
  const n = f.spine.length;
  const maxW = 14 * f.scale;
  // Swimming undulation grows toward the tail.
  const pts = f.spine.map((p, i) => {
    const a = i === 0 ? f.angle : Math.atan2(f.spine[i - 1].y - p.y, f.spine[i - 1].x - p.x);
    const wave = f.still ? 0 : Math.sin(f.phase - i * 0.55) * 3.2 * f.scale * (i / n);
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

export function drawCells(ctx: CanvasRenderingContext2D, cells: Map<number, Cell>, cols: number) {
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
}
