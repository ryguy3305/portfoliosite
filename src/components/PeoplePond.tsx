"use client";

import { useEffect, useRef, useState } from "react";
import { creatureCount, makeFish } from "@/components/KoiPond";
import { CELL, SPACING, drawCells, noise, rasterizeFish, type Cell, type Fish, type SignedFish } from "@/lib/koi";

// The “people” scene: the landscape's own dots let go and fall away into the dark, leaving the site's original pond,
// where the fish visitors signed swim. Leaving plays it backwards.
const DIM = 0.5; // the landscape's opacity behind the bio (.start-art canvas in globals.css)

// Every dot is a GL point that starts exactly where dotScene drew it.
const VERTEX = `#version 300 es
precision highp float;
uniform sampler2D photo;
uniform vec4 art;        // x, y, width, height of the landscape on screen
uniform vec2 screen, origin;
uniform float fall, pitch, dpr;
uniform int cols;
out vec4 color;
const float EXTENT = 1.2;
float rand(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
void main() {
  vec2 cell = vec2(gl_VertexID % cols, gl_VertexID / cols);
  vec2 start = origin + (cell + 0.5) * pitch;
  float a = rand(cell), b = rand(cell + 7.0);
  // Dots let go from the tree outward, brighten as they come loose, then sink out of sight.
  vec2 tree = art.xy + art.zw * vec2(0.506, 0.4145);
  float p = clamp((fall - distance(start, tree) / length(screen) - 0.7 * b) / (1.5 + 0.5 * a), 0.0, 1.0);
  vec2 pos = start + vec2(sin(p * 7.0 + a * 20.0) * 14.0 * p, (0.25 + 0.3 * b) * screen.y * p * p);
  float alpha = mix(${DIM}, 0.9, smoothstep(0.0, 0.3, p)) * (1.0 - smoothstep(0.45, 1.0, p));
  color = vec4(textureLod(photo, (start - art.xy) / art.zw, 1.8).rgb * alpha, alpha);
  gl_Position = vec4(pos / screen * vec2(2, -2) + vec2(-1, 1), 0, 1);
  gl_PointSize = 1.2 * pitch * dpr;
}`;

const FRAGMENT = `#version 300 es
precision highp float;
uniform float pixel;
in vec4 color;
out vec4 outColor;
void main() {
  outColor = color * (1.0 - smoothstep(0.39 - pixel, 0.39 + pixel, length(gl_PointCoord - 0.5) * 1.2));
}`;

const FALL = 3.8; // seconds until the last dot is gone
const ARRIVE = 1.8; // seconds before the fish swim in
const SWAP_EVERY = 10; // seconds between one fish leaving and the next arriving, when there are more than fit
const FRAME_MS = 1000 / 30;

type PondFish = Fish & { id: number; leaving?: boolean };
type Card = { name: string; message: string | null; place: React.CSSProperties };

// Beside the fish on wide screens, above or below it on narrow ones; always clear of the text at the top.
function placeCard(f: Fish): React.CSSProperties {
  const W = window.innerWidth, H = window.innerHeight, pad = 14 * f.scale + 24;
  const xs = f.spine.map(p => p.x), ys = f.spine.map(p => p.y);
  const left = Math.min(...xs) - pad, right = Math.max(...xs) + pad, top = Math.min(...ys) - pad, bottom = Math.max(...ys) + pad;
  if (W >= 860) {
    const y = Math.min(Math.max(top, H * 0.27), H * 0.5);
    return { left: left + right > W ? Math.min(left, W - 24) - 340 : Math.max(right, 24), top: y, maxHeight: H - y - 24 };
  }
  const ceiling = H * 0.05 + 64;
  return H - bottom > top - ceiling ? { left: 24, top: bottom, maxHeight: H - bottom - 24 } : { left: 24, bottom: H - top, maxHeight: top - ceiling };
}

// Stand-ins so the pond can be judged locally, where few fish are signed. Never shown in production.
const SAMPLES: SignedFish[] = process.env.NODE_ENV === "development"
  ? Array.from({ length: 13 }, (_, i) => ({ id: -1 - i, name: `Sample fish ${i + 1}`, message: i % 3 ? "Only here in development" : "This is a longer sample message, to see how the card handles someone with a lot to say. ".repeat(i ? 2 : 8).trim(), variety: i % 6, seed: i * 7.3, colors: [null, null, "63", "50", "81", null][i % 6], paint: null, created_at: "" }))
  : [];

const fetchFish = (): Promise<SignedFish[]> => fetch("/api/fish").then(r => (r.ok ? r.json() : [])).catch(() => []);

const loadPhoto = async () => {
  const img = new Image();
  img.src = "/start/tree.webp";
  await img.decode();
  return img;
};

export default function PeoplePond({ artRef, leaving, onClosed }: { artRef: React.RefObject<HTMLElement | null>; leaving: boolean; onClosed: () => void }) {
  // The message card, and the fish that holds still while it's open.
  const [card, setCard] = useState<Card | null>(null);
  const pickedRef = useRef<PondFish>(undefined);
  const closeCard = () => { pickedRef.current = undefined; setCard(null); };
  const leavingRef = useRef(leaving);
  const closedRef = useRef(onClosed);
  const runningRef = useRef(false);
  useEffect(() => {
    leavingRef.current = leaving;
    closedRef.current = onClosed;
    if (leaving && !runningRef.current) onClosed();
  }, [leaving, onClosed]);

  // Without motion nothing redraws by itself.
  const redrawRef = useRef(() => {});
  useEffect(() => redrawRef.current(), [card]);

  // Esc closes an open card before it leaves the pond.
  useEffect(() => {
    if (!card) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.preventDefault();
      pickedRef.current = undefined;
      setCard(null);
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [card]);

  const dotsRef = useRef<HTMLCanvasElement>(null);
  const fishRef = useRef<HTMLCanvasElement>(null);
  const labelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const dotsCanvas = dotsRef.current, canvas = fishRef.current, label = labelRef.current, art = artRef.current;
    const gl = dotsCanvas?.getContext("webgl2"), ctx = canvas?.getContext("2d");
    if (!dotsCanvas || !canvas || !label || !art || !gl || !ctx) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let stopped = false, raf = 0;
    let cleanup = () => {};

    Promise.all([loadPhoto(), fetchFish()]).then(([photo, signed]) => {
      if (stopped) return;
      const program = gl.createProgram();
      for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const) {
        const shader = gl.createShader(type)!;
        gl.shaderSource(shader, source);
        gl.compileShader(shader);
        gl.attachShader(program, shader);
      }
      gl.linkProgram(program);
      gl.useProgram(program);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      const at = (name: string) => gl.getUniformLocation(program, name);
      const uFall = at("fall");
      gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, photo);
      gl.generateMipmap(gl.TEXTURE_2D);

      let W = 0, H = 0, cols = 0, dots = 0, max = 0;
      let fish: PondFish[] = [];
      let queue = signed.concat(SAMPLES.slice(0, Math.max(0, 14 - signed.length)));
      const food: { x: number; y: number; born: number }[] = [];
      const ripples: { x: number; y: number; born: number }[] = [];
      let lastSwap = 0, dim = 0, held: PondFish | undefined;
      let pointer: { x: number; y: number } | null = null;
      const began = performance.now();
      let last = began, time = 0, fall = still ? FALL : 0, drawnFall = -1;

      const resize = () => {
        W = window.innerWidth; H = window.innerHeight;
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        // The landscape's grid, trimmed to the screen; numbers match dotScene.ts.
        // The browser draws the landscape's canvas on whole pixels.
        const box = art.getBoundingClientRect(), px = box.width / 2352, pitch = 3.4 * px;
        const left = Math.round(box.left * dpr) / dpr, top = Math.round(box.top * dpr) / dpr;
        let ox = left - 3 * px, oy = top - 1.4 * px;
        ox += Math.floor(-ox / pitch) * pitch; oy += Math.floor(-oy / pitch) * pitch;
        const across = Math.ceil((W - ox) / pitch);
        dots = across * Math.ceil((H - oy) / pitch);
        for (const c of [dotsCanvas, canvas]) { c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); }
        gl.viewport(0, 0, dotsCanvas.width, dotsCanvas.height);
        gl.uniform4f(at("art"), left, top, box.width, box.height);
        gl.uniform2f(at("screen"), W, H);
        gl.uniform2f(at("origin"), ox, oy);
        gl.uniform1f(at("pitch"), pitch);
        gl.uniform1f(at("dpr"), dpr);
        gl.uniform1f(at("pixel"), Math.min(0.2, 0.6 / (pitch * dpr)));
        gl.uniform1i(at("cols"), across);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        cols = Math.ceil(W / CELL);
        max = creatureCount(W, H);
        drawnFall = -1;
        render();
      };

      const add = (s: SignedFish) => fish.push({ ...makeFish(W, H, 0, !still, s), id: s.id });

      const swim = (dt: number) => {
        for (const f of fish) {
          if (f === pickedRef.current) { f.phase += dt * 2; continue; }
          const head = f.spine[0];
          let target: number | null = null, nearest: (typeof food)[number] | null = null, nearestD = 700;
          for (const p of food) {
            const d = Math.hypot(p.x - head.x, p.y - head.y);
            if (d < nearestD) { nearest = p; nearestD = d; }
          }
          if (f.leaving) { target = head.x < W / 2 ? Math.PI : 0; nearest = null; }
          else if (nearest) {
            target = Math.atan2(nearest.y - head.y, nearest.x - head.x);
            if (nearestD < 10 * f.scale) food.splice(food.indexOf(nearest), 1);
          } else if (head.x < -20 || head.x > W + 20 || head.y < -20 || head.y > H + 20) {
            target = Math.atan2(H / 2 - head.y, W / 2 - head.x);
          }
          if (target === null) f.angle += (noise(time / 4 + f.seed, f.seed + f.id) - 0.5) * 2.4 * dt;
          else {
            const diff = Math.atan2(Math.sin(target - f.angle), Math.cos(target - f.angle)), rate = nearest ? 3 : 1.4;
            f.angle += Math.max(-rate * dt, Math.min(rate * dt, diff));
          }
          const speed = f.speed * (nearest ? 1.8 : 1) * (f === held ? 0.15 : 1);
          head.x += Math.cos(f.angle) * speed * dt;
          head.y += Math.sin(f.angle) * speed * dt;
          f.phase += dt * (2 + speed / 12);
          for (let i = 1; i < f.spine.length; i++) {
            const a = f.spine[i - 1], b = f.spine[i], d = Math.hypot(b.x - a.x, b.y - a.y) || 1, gap = SPACING * f.scale;
            b.x = a.x + ((b.x - a.x) / d) * gap;
            b.y = a.y + ((b.y - a.y) / d) * gap;
          }
        }
        fish = fish.filter(f => !f.leaving || (f.spine[0].x > -180 && f.spine[0].x < W + 180));
      };

      // Let everyone have a turn: once the pond is full, the fish that's been here longest makes room for the next.
      const rotate = () => {
        while (queue.length && fish.length < max) add(queue.shift()!);
        if (time - lastSwap < SWAP_EVERY) return;
        lastSwap = time;
        const oldest = fish.find(f => !f.leaving && f !== held);
        if (queue.length) { if (oldest) oldest.leaving = true; }
        else fetchFish().then(more => { queue = more.filter(s => !fish.some(f => f.id === s.id)); });
      };

      const findHeld = () => pickedRef.current ? pickedRef.current : pointer ? [...fish].reverse().find(f => f.spine.some(p => Math.hypot(p.x - pointer!.x, p.y - pointer!.y) < 16 * f.scale)) : undefined;

      const render = () => {
        if (fall !== drawnFall) {
          drawnFall = fall;
          gl.clear(gl.COLOR_BUFFER_BIT);
          gl.uniform1f(uFall, fall);
          if (fall < FALL) gl.drawArrays(gl.POINTS, 0, dots);
        }
        const cells = new Map<number, Cell>();
        for (const rp of ripples) {
          const age = (time - rp.born) / 1.2, radius = 8 + age * 70;
          for (let a = 0; a < Math.PI * 2; a += CELL / radius / 1.5) {
            const c = Math.floor((rp.x + Math.cos(a) * radius) / CELL), r = Math.floor((rp.y + Math.sin(a) * radius) / CELL);
            if (c >= 0 && c < cols && r >= 0) cells.set(r * cols + c, { color: [120, 140, 150], alpha: 0.5 * (1 - age), glyph: "." });
          }
        }
        for (const p of food) cells.set(Math.floor(p.y / CELL) * cols + Math.floor(p.x / CELL), { color: [226, 192, 112], alpha: 1 - (time - p.born) / 20, glyph: "o" });
        // Everything but the fish being read steps back.
        for (const f of fish) if (f !== held) rasterizeFish(f, cells, cols);
        if (dim) for (const cell of cells.values()) cell.alpha *= 1 - dim;
        if (held) rasterizeFish(held, cells, cols);
        ctx.clearRect(0, 0, W, H);
        drawCells(ctx, cells, cols);
        canvas.style.opacity = leavingRef.current ? `${Math.max(0, (fall / FALL) * 2 - 1)}` : "1";

        // Hovering shows the name; the card takes over once it's open.
        canvas.style.cursor = held && !pickedRef.current ? "pointer" : "";
        label.hidden = !held || !!pickedRef.current;
        if (held && !label.hidden) {
          const x = held.spine[3].x, y = Math.max(...held.spine.map(p => p.y)) + 14 * held.scale;
          label.textContent = held.signer!.name;
          label.style.left = `${Math.max(8, Math.min(W - label.offsetWidth - 8, x - label.offsetWidth / 2))}px`;
          label.style.top = `${Math.max(8, Math.min(H - label.offsetHeight - 8, y + 8))}px`;
        }
      };

      const frame = (now: number) => {
        raf = requestAnimationFrame(frame);
        // The fall runs at full speed; after that the pond keeps its original, slower beat.
        if (fall === FALL && !leavingRef.current && now - last < FRAME_MS) return;
        const dt = Math.min(0.1, (now - last) / 1000);
        last = now;
        time = (now - began) / 1000;
        fall = Math.min(FALL, Math.max(0, fall + (leavingRef.current ? -1.8 : 1) * dt));
        if (leavingRef.current && !fall) return closedRef.current();
        if (time > ARRIVE) rotate();
        while (food.length && time - food[0].born > 20) food.shift();
        while (ripples.length && time - ripples[0].born > 1.2) ripples.shift();
        held = leavingRef.current ? undefined : findHeld();
        const goal = pickedRef.current ? 0.85 : held ? 0.5 : 0;
        dim += Math.max(-3 * dt, Math.min(3 * dt, goal - dim));
        swim(dt);
        render();
      };

      const redraw = () => { held = findHeld(); dim = pickedRef.current ? 0.85 : held ? 0.5 : 0; render(); };
      if (still) redrawRef.current = redraw;
      const onMove = (e: PointerEvent) => {
        pointer = (e.target as Element).closest("a, button, .pond-card") ? null : { x: e.clientX, y: e.clientY };
        if (still) redraw();
      };
      // Clicking a fish opens its message; clicking the water closes it, or drops food.
      const onDown = (e: PointerEvent) => {
        onMove(e);
        if (!pointer || leavingRef.current) return;
        if (pickedRef.current) {
          pickedRef.current = undefined;
          setCard(null);
          if (!findHeld()) return;
        }
        const hit = findHeld();
        if (hit) {
          pickedRef.current = hit;
          setCard({ name: hit.signer!.name, message: hit.signer!.message, place: placeCard(hit) });
          return;
        }
        if (still) return;
        ripples.push({ x: e.clientX, y: e.clientY, born: time });
        for (let i = 0; i < 4; i++) food.push({ x: e.clientX + (Math.random() - 0.5) * 30, y: e.clientY + (Math.random() - 0.5) * 30, born: time });
      };

      resize();
      if (still) { while (queue.length && fish.length < max) add(queue.shift()!); render(); }
      else raf = requestAnimationFrame(frame);
      // The same dots are drawn here now, so the landscape's own canvas can go.
      art.style.visibility = "hidden";
      runningRef.current = !still;
      window.addEventListener("resize", resize);
      window.addEventListener("pointermove", onMove);
      window.addEventListener("pointerdown", onDown);
      cleanup = () => {
        art.style.visibility = "";
        runningRef.current = false;
        redrawRef.current = () => {};
        window.removeEventListener("resize", resize);
        window.removeEventListener("pointermove", onMove);
        window.removeEventListener("pointerdown", onDown);
      };
    });

    return () => { stopped = true; cancelAnimationFrame(raf); cleanup(); };
  }, [artRef]);

  return (
    <div className="pond">
      <canvas ref={dotsRef} aria-hidden="true" />
      <canvas ref={fishRef} role="img" aria-label="A pond of fish made by visitors" />
      <div ref={labelRef} className="koi-label" hidden />
      {card && !leaving && (
        <div className="pond-card" role="status" style={card.place}>
          <strong>{card.name}</strong>
          <p>{card.message || "Left a fish, but no message."}</p>
          <button type="button" onClick={closeCard}>close</button>
        </div>
      )}
    </div>
  );
}
