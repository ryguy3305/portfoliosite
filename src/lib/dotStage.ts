import { cities } from "@/components/ConcertMap";

// Rearranges the landscape's own dots into other scenes and back. Every dot keeps its size; only its place and color change.
// Grid numbers match dotScene.ts: dots are 3.4 photo pixels apart on a 2352 by 1568 photo.
// Photos: mountains.webp is by Sam Ferrara (unsplash.com/photos/1527pjeb6jg, Unsplash License); galaxy.webp is NGC 1232 by ESO
// (eso.org/public/images/eso9845d, CC BY 4.0, credited on the page). The cube and cards are drawn for this site.
export const DIM = 0.5; // the landscape's opacity behind the bio (.start-art canvas in globals.css)

export type Scene = "mountains" | "galaxy" | "concerts" | "cubes" | "games" | "cards" | "albums";

const PICTURES: Partial<Record<Scene, string>> = { concerts: "map.png", cubes: "cube.png", games: "games.png", cards: "cards.png", albums: "albums.webp" };
const SPREAD = 0.9; // how far apart the first and last dots set off, relative to one dot's trip

// A dot goes from a to b. The galaxy's b is a spot on its disk, which disk turns and tilts around center.
const VERTEX = `#version 300 es
precision highp float;
in vec2 a, b, rnd;
in vec4 colorA, colorB;
uniform vec2 screen, center, pivot;
uniform mat2 disk;
uniform float t, lift, swirl, size;
out vec4 color;
void main() {
  float p = clamp(t * ${(1 + SPREAD).toFixed(2)} - rnd.x * ${SPREAD.toFixed(2)}, 0.0, 1.0);
  float e = p * p * (3.0 - 2.0 * p), arc = sin(3.14159265 * p);
  vec2 pos = mix(a, center + disk * b, e);
  pos.y += lift * arc * (0.4 + 0.6 * rnd.y);
  float turn = swirl * arc, c = cos(turn), s = sin(turn);
  pos = pivot + mat2(c, s, -s, c) * (pos - pivot);
  color = mix(colorA, colorB, e);
  gl_Position = vec4(pos / screen * vec2(2, -2) + vec2(-1, 1), color.a == 0.0 ? 2 : 0, 1);
  gl_PointSize = size;
}`;

const FRAGMENT = `#version 300 es
precision highp float;
uniform float pixel;
in vec4 color;
out vec4 outColor;
void main() { outColor = color * (1.0 - smoothstep(0.39 - pixel, 0.39 + pixel, length(gl_PointCoord - 0.5) * 1.2)); }`;

// Reads the photo's color at every dot, exactly as dotScene does.
const READ_VERTEX = `#version 300 es
void main() { gl_Position = vec4(gl_VertexID == 1 ? 3 : -1, gl_VertexID == 2 ? 3 : -1, 0, 1); }`;
const READ_FRAGMENT = `#version 300 es
precision highp float;
uniform sampler2D photo;
uniform vec4 grid; // first dot's center and the gap, in photo widths and heights
out vec4 outColor;
void main() { outColor = vec4(textureLod(photo, grid.xy + floor(gl_FragCoord.xy) * grid.zw, 1.8).rgb, 1); }`;

type Spots = { xy: Float32Array; color: Uint8Array };
type Trip = { from: Spots; to: Spots; scene: Scene; lift: number; swirl: number; pivot: [number, number]; seconds: number };

// Bitmaps are decoded off the main thread; an <img> would be decoded again when drawn, stalling the page.
const images = new Map<string, Promise<ImageBitmap>>();
const load = (src: string) => {
  if (!images.has(src)) images.set(src, fetch(src).then(r => r.blob()).then(blob => createImageBitmap(blob)));
  return images.get(src)!;
};

// Lets the page draw a frame between heavy steps.
const breathe = () => new Promise(resolve => setTimeout(resolve));

const compile = (gl: WebGL2RenderingContext, vertex: string, fragment: string) => {
  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  return program;
};

const random = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let r = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
  return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
};

// Item numbers 0 to n, ordered by key. Plain loops, because Array.from is slow at this size.
const order = (n: number, key: (i: number) => number) => {
  const packed = new Float64Array(n), items = new Uint32Array(n);
  for (let i = 0; i < n; i++) packed[i] = Math.round(key(i) * 16) * n + i;
  packed.sort();
  for (let i = 0; i < n; i++) items[i] = packed[i] % n;
  return items;
};

const pixelsOf = (img: CanvasImageSource, w: number, h: number, x = 0, y = 0, dw = w, dh = h, extra?: (ctx: CanvasRenderingContext2D) => void) => {
  const canvas = document.createElement("canvas");
  canvas.width = w; canvas.height = h;
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(img, x, y, dw, dh);
  extra?.(ctx);
  return ctx.getImageData(0, 0, w, h).data;
};

// Where project i's star sits on the galaxy's disk, as a share of its radius.
export const starSpot = (i: number, count: number) => {
  const angle = i * 2.4 + 0.5, r = 0.5 + 0.3 * (i / Math.max(1, count - 1));
  return [Math.cos(angle) * r, Math.sin(angle) * r] as const;
};

export async function createDotStage(canvas: HTMLCanvasElement, art: HTMLElement, onFrame: (place: (x: number, y: number) => [number, number], shown: number, scene: Scene) => void) {
  const gl = canvas.getContext("webgl2");
  if (!gl) return null;
  const photo = await load("/start/tree.webp");
  const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const reader = compile(gl, READ_VERTEX, READ_FRAGMENT), program = compile(gl, VERTEX, FRAGMENT);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, photo);
  gl.generateMipmap(gl.TEXTURE_2D);
  const photoTexture = gl.getParameter(gl.TEXTURE_BINDING_2D) as WebGLTexture;
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

  const buffers = Object.fromEntries(["a", "b", "rnd", "colorA", "colorB"].map(name => {
    const buffer = gl.createBuffer(), spot = gl.getAttribLocation(program, name), colors = name.startsWith("color");
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.enableVertexAttribArray(spot);
    gl.vertexAttribPointer(spot, colors ? 4 : 2, colors ? gl.UNSIGNED_BYTE : gl.FLOAT, colors, 0, 0);
    return [name, buffer];
  }));
  const fill = (name: string, data: Float32Array | Uint8Array) => {
    gl.bindBuffer(gl.ARRAY_BUFFER, buffers[name]);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
  };
  const uniform = Object.fromEntries(["screen", "center", "pivot", "disk", "t", "lift", "swirl", "size", "pixel"].map(name => [name, gl.getUniformLocation(program, name)]));

  let W = 0, H = 0, dpr = 1, pitch = 1, ox = 0, oy = 0, cols = 0, rows = 0, n = 0;
  let home: Spots, rnd: Float32Array;
  let trip: Trip | null = null, t = 0, way = 1, turned = 0, last = 0, raf = 0, stopped = false, wanted: Scene | null = null;
  let closed: (() => void) | null = null;

  // The landscape's grid, trimmed to the screen. The browser draws its canvas on whole pixels.
  const layout = () => {
    W = window.innerWidth; H = window.innerHeight;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    const box = art.getBoundingClientRect(), px = box.width / 2352;
    pitch = 3.4 * px;
    const left = Math.round(box.left * dpr) / dpr, top = Math.round(box.top * dpr) / dpr;
    ox = left - 3 * px; oy = top - 1.4 * px;
    ox += Math.floor(-ox / pitch) * pitch; oy += Math.floor(-oy / pitch) * pitch;
    cols = Math.ceil((W - ox) / pitch); rows = Math.ceil((H - oy) / pitch);
    n = cols * rows;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);

    const target = gl.createTexture(), frame = gl.createFramebuffer(), colors = new Uint8Array(n * 4);
    gl.bindTexture(gl.TEXTURE_2D, target);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, cols, rows, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, target, 0);
    gl.bindTexture(gl.TEXTURE_2D, photoTexture);
    gl.viewport(0, 0, cols, rows);
    gl.useProgram(reader);
    gl.uniform4f(gl.getUniformLocation(reader, "grid"), (ox + pitch / 2 - left) / box.width, (oy + pitch / 2 - top) / box.height, pitch / box.width, pitch / box.height);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.readPixels(0, 0, cols, rows, gl.RGBA, gl.UNSIGNED_BYTE, colors);
    gl.deleteFramebuffer(frame);
    gl.deleteTexture(target);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, canvas.width, canvas.height);

    const rand = random(7), xy = new Float32Array(n * 2), treeX = box.left + box.width * 0.506, treeY = box.top + box.height * 0.4145, far = Math.hypot(W, H);
    rnd = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) {
      xy[i * 2] = ox + ((i % cols) + 0.5) * pitch;
      xy[i * 2 + 1] = oy + (Math.floor(i / cols) + 0.5) * pitch;
      for (let k = 0; k < 4; k++) colors[i * 4 + k] = Math.round(colors[i * 4 + k] * DIM);
      rnd[i * 2] = 0.5 * Math.min(1, Math.hypot(xy[i * 2] - treeX, xy[i * 2 + 1] - treeY) / far) + 0.5 * rand();
      rnd[i * 2 + 1] = rand();
    }
    home = { xy, color: colors };
    fill("rnd", rnd);
    gl.useProgram(program);
    gl.uniform2f(uniform.screen, W, H);
    gl.uniform1f(uniform.size, 1.2 * pitch * dpr);
    gl.uniform1f(uniform.pixel, Math.min(0.2, 0.6 / (pitch * dpr)));
  };

  const galaxy = () => W >= 860
    ? { x: W * 0.67, y: H * 0.56, r: Math.min(W * 0.37, H * 0.72) }
    : H > 680 ? { x: W * 0.5, y: H * 0.78, r: Math.min(W * 0.62, H * 0.32) } : { x: W * 0.5, y: H * 0.83, r: H * 0.26 }; // short phones

  // The galaxy's disk on screen: turned, flattened, then leaned over. Other scenes are already in screen pixels.
  const view = (scene: Scene): { center: [number, number]; disk: [number, number, number, number] } => {
    if (scene !== "galaxy") return { center: [0, 0], disk: [1, 0, 0, 1] };
    const { x, y, r } = galaxy(), c = Math.cos(turned) * r, s = Math.sin(turned) * r, flat = 0.6, lc = Math.cos(-0.32), ls = Math.sin(-0.32);
    return { center: [x, y], disk: [lc * c - ls * flat * s, ls * c + lc * flat * s, -lc * s - ls * flat * c, -ls * s + lc * flat * c] };
  };

  // Sends the lit spots to the nearest dots in reading order, so neighbors travel together. Spare dots fade where they are.
  const assign = (from: Spots, spots: number[], colors: number[]): Spots => {
    const count = Math.min(n, spots.length / 2), xy = from.xy.slice(), color = new Uint8Array(n * 4), rand = random(3), band = W / 24;
    const pick = order(n, i => (from.color[i * 4 + 3] ? 0 : 1) + rand()).subarray(0, count);
    const key = (x: number, y: number) => Math.floor(Math.max(0, x + (rand() - 0.5) * band) / band) * 10000 + y;
    const dots = order(count, i => key(from.xy[pick[i] * 2], from.xy[pick[i] * 2 + 1]));
    let minX = Infinity, maxX = -Infinity;
    for (let i = 0; i < count; i++) { minX = Math.min(minX, spots[i * 2]); maxX = Math.max(maxX, spots[i * 2]); }
    const stretch = W / (maxX - minX || 1);
    const places = order(count, i => key((spots[i * 2] - minX) * stretch, spots[i * 2 + 1] + 5000));
    for (let i = 0; i < count; i++) {
      const d = pick[dots[i]], s = places[i];
      xy[d * 2] = spots[s * 2]; xy[d * 2 + 1] = spots[s * 2 + 1];
      for (let k = 0; k < 4; k++) color[d * 4 + k] = colors[s * 4 + k];
    }
    return { xy, color };
  };

  const build = async (scene: Scene, from: () => Spots): Promise<Spots> => {
    if (scene === "mountains") {
      const img = await load("/scenes/mountains.webp");
      // The peaks sit just past the middle, under the text; the sky's top edge continues above the photo.
      const h = Math.max(rows * (W >= 860 ? 0.86 : 0.66), cols / 1.5), w = h * 1.5, top = Math.round(rows * (W >= 860 ? 0.56 : H > 680 ? 0.64 : 0.72) - h * 0.36);
      const data = pixelsOf(img, cols, rows, (cols - w) * (W >= 860 ? 0.5 : 0.28), top, w, h, ctx => {
        if (top > 0) ctx.drawImage(ctx.canvas, 0, top + 1, cols, 2, 0, 0, cols, top + 1);
      });
      const xy = new Float32Array(n * 2), color = new Uint8Array(n * 4), rand = random(5);
      for (let c = 0; c < cols; c++) {
        // Dots stay in their column but trade heights, so the range builds itself from the dots below and above.
        const slots = order(rows, r => r + rand() * rows * 0.45);
        for (let r = 0; r < rows; r++) {
          const i = r * cols + c, spot = slots[r] * cols + c;
          xy[i * 2] = home.xy[spot * 2]; xy[i * 2 + 1] = home.xy[spot * 2 + 1];
          const strength = 0.34 + 0.5 * Math.min(1, Math.max(0, (slots[r] / rows - 0.2) / 0.35));
          for (let k = 0; k < 3; k++) color[i * 4 + k] = data[spot * 4 + k] * strength;
          color[i * 4 + 3] = 255 * strength;
        }
      }
      return { xy, color };
    }

    if (scene === "galaxy") {
      const size = 450, data = pixelsOf(await load("/scenes/galaxy.webp"), size, size), rand = random(11);
      await breathe();
      const { r } = galaxy(), dots = Math.floor(Math.min(n * 0.8, (2.6 * r * r) / (pitch * pitch))), spots: number[] = [], colors: number[] = [];
      // Brighter parts of the photo get more dots: pick along a running total of brightness.
      const brightness = (at: number) => (data[at] * 0.35 + data[at + 1] * 0.4 + data[at + 2] * 0.25) / 255;
      const total = new Float64Array(size * size);
      for (let i = 0, sum = 0; i < total.length; i++) total[i] = sum += Math.min(1, brightness(i * 4) * 1.6);
      for (let d = 0; d < dots; d++) {
        const goal = rand() * total[total.length - 1];
        let low = 0, high = total.length - 1;
        while (low < high) { const mid = (low + high) >> 1; if (total[mid] < goal) low = mid + 1; else high = mid; }
        const at = low * 4, gain = Math.min(1.9, 235 / Math.max(data[at], data[at + 1], data[at + 2])), alpha = Math.min(1, 0.45 + brightness(at) * 1.1);
        spots.push((((low % size) + rand()) / size) * 2 - 1, ((Math.floor(low / size) + rand()) / size) * 2 - 1);
        for (let k = 0; k < 3; k++) colors.push(data[at + k] * gain * alpha);
        colors.push(255 * alpha);
      }
      await breathe();
      // Some of the rest become stars scattered behind it; they turn with the disk too.
      for (let i = 0; i < dots * 0.02; i++) {
        const angle = rand() * 6.2832, far = 0.9 + rand() * 2.2, alpha = 0.12 + rand() * 0.4;
        spots.push(Math.cos(angle) * far, Math.sin(angle) * far);
        colors.push(215 * alpha, 225 * alpha, 245 * alpha, 255 * alpha);
      }
      const start = from(), { center: [x, y], disk: [a, b, c, d] } = view("galaxy");
      // Match dots to spots where they'll appear on screen, then store the spot on the disk.
      const seen: number[] = [];
      for (let i = 0; i < spots.length; i += 2) seen.push(x + a * spots[i] + c * spots[i + 1], y + b * spots[i] + d * spots[i + 1]);
      const to = assign(start, seen, colors), det = a * d - b * c;
      for (let i = 0; i < n; i++) {
        const dx = to.xy[i * 2] - x, dy = to.xy[i * 2 + 1] - y;
        to.xy[i * 2] = (d * dx - c * dy) / det; to.xy[i * 2 + 1] = (a * dy - b * dx) / det;
      }
      return to;
    }

    const img = await load(`/scenes/${PICTURES[scene]}`);
    const room = W >= 860 ? { x: W * 0.69, y: H * 0.55, w: W * 0.52, h: H * 0.7 } : { x: W / 2, y: H * 0.79, w: W - 48, h: H * 0.36 };
    const fit = Math.min(room.w / img.width, room.h / img.height, scene === "games" ? Infinity : 640 / Math.max(img.width * 0.8, img.height));
    // The dotted characters look right only when every one of their dots is whole, or doubled.
    const scale = scene === "games" ? Math.max(Math.min(1, fit / pitch), Math.floor(fit / pitch)) : fit / pitch;
    const w = img.width * scale, h = img.height * scale;
    const x = Math.round((room.x - ox) / pitch - w / 2), y = Math.round((room.y - oy) / pitch - h / 2);
    const data = pixelsOf(img, cols, rows, x, y, w, h, ctx => {
      if (scene !== "concerts") return;
      for (const city of cities) {
        ctx.fillStyle = "#ef7d92";
        ctx.beginPath();
        ctx.arc(x + (city.x / 480) * w, y + (city.y / 260) * h, Math.max(1.6, (w / 480) * (3.4 + city.stops.length * 0.35)), 0, 7);
        ctx.fill();
      }
    });
    const spots: number[] = [], colors: number[] = [];
    for (let i = 0; i < n; i++) if (data[i * 4 + 3] > 40) {
      const alpha = data[i * 4 + 3] / 255;
      spots.push(home.xy[i * 2], home.xy[i * 2 + 1]);
      colors.push(data[i * 4] * alpha, data[i * 4 + 1] * alpha, data[i * 4 + 2] * alpha, data[i * 4 + 3]);
    }
    return assign(from(), spots, colors);
  };

  // Where every dot is right now. The math matches the vertex shader.
  const now = (): Spots => {
    if (!trip) return home;
    const xy = new Float32Array(n * 2), color = new Uint8Array(n * 4), { from, to, lift, swirl, pivot } = trip, { center, disk } = view(trip.scene);
    for (let i = 0; i < n; i++) {
      const x = i * 2, y = x + 1, p = Math.min(1, Math.max(0, t * (1 + SPREAD) - rnd[x] * SPREAD)), e = p * p * (3 - 2 * p), arc = Math.sin(Math.PI * p);
      const bx = center[0] + disk[0] * to.xy[x] + disk[2] * to.xy[y], by = center[1] + disk[1] * to.xy[x] + disk[3] * to.xy[y];
      const dx = from.xy[x] + (bx - from.xy[x]) * e - pivot[0], dy = from.xy[y] + (by - from.xy[y]) * e + lift * arc * (0.4 + 0.6 * rnd[y]) - pivot[1];
      const c = Math.cos(swirl * arc), s = Math.sin(swirl * arc);
      xy[x] = pivot[0] + c * dx - s * dy; xy[y] = pivot[1] + s * dx + c * dy;
      for (let k = i * 4; k < i * 4 + 4; k++) color[k] = from.color[k] + (to.color[k] - from.color[k]) * e;
    }
    return { xy, color };
  };

  const draw = () => {
    gl.clear(gl.COLOR_BUFFER_BIT);
    const { center, disk } = view(trip?.scene ?? "mountains");
    gl.uniform2f(uniform.center, ...center);
    gl.uniformMatrix2fv(uniform.disk, false, disk);
    gl.uniform1f(uniform.t, t);
    gl.drawArrays(gl.POINTS, 0, n);
    if (trip) onFrame((x, y) => [center[0] + disk[0] * x + disk[2] * y, center[1] + disk[1] * x + disk[3] * y], t, trip.scene);
  };

  const start = (next: Trip, at: number, direction: number) => {
    trip = next; t = at; way = direction;
    fill("a", next.from.xy); fill("b", next.to.xy); fill("colorA", next.from.color); fill("colorB", next.to.color);
    gl.uniform2f(uniform.pivot, ...next.pivot);
    gl.uniform1f(uniform.lift, next.lift);
    gl.uniform1f(uniform.swirl, next.swirl);
    if (still) t = direction > 0 ? 1 : 0;
    draw();
    run();
  };

  const frame = (time: number) => {
    raf = 0;
    if (stopped) return;
    const dt = Math.min(0.05, (time - last) / 1000);
    last = time;
    if (trip) t = Math.min(1, Math.max(0, t + (way * dt) / trip.seconds));
    if (trip?.scene === "galaxy" && !still) turned -= dt * 0.035;
    draw();
    if (way < 0 && t === 0) return closed?.();
    run();
  };
  // Draws only while something moves.
  const run = () => {
    if (raf || stopped) return;
    if (still && way < 0) return closed?.();
    if ((way > 0 ? t < 1 : t > 0) || (trip?.scene === "galaxy" && !still)) { last = performance.now(); raf = requestAnimationFrame(frame); }
  };

  const motion = (scene: Scene) => {
    const g = galaxy();
    return scene === "mountains" ? { lift: H * 0.3, swirl: 0, pivot: [0, 0] as [number, number], seconds: 2.8 }
      : scene === "galaxy" ? { lift: 0, swirl: 1.1, pivot: [g.x, g.y] as [number, number], seconds: 3 }
        : { lift: H * 0.05, swirl: 0, pivot: [0, 0] as [number, number], seconds: 1.9 };
  };

  const show = async (scene: Scene) => {
    if (wanted === scene) return;
    wanted = scene;
    closed = null;
    let from = home;
    const to = await build(scene, () => (from = now()));
    if (stopped || wanted !== scene) return;
    start({ from: scene === "mountains" ? now() : from, to, scene, ...motion(scene) }, 0, 1);
  };

  // Back to the landscape: the same trip in reverse, or straight home from whichever scene came last.
  const leave = (done: () => void) => {
    wanted = null;
    closed = done;
    if (!trip) return done();
    if (trip.from === home) { way = -1; run(); return; }
    const { scene } = trip, here = t === 1 ? trip.to : now();
    start({ ...trip, from: home, to: here, scene: t === 1 ? scene : "mountains", ...motion(scene) }, 1, -1);
  };

  const onResize = async () => {
    layout();
    const scene = wanted;
    if (!scene) { trip = null; closed?.(); return; }
    trip = null;
    const to = await build(scene, () => home);
    if (stopped || wanted !== scene) return;
    start({ from: home, to, scene, ...motion(scene) }, 1, 1);
  };

  layout();
  fill("a", home!.xy); fill("b", home!.xy); fill("colorA", home!.color); fill("colorB", home!.color);
  draw();
  window.addEventListener("resize", onResize);
  await breathe();
  return { show, leave, destroy: () => { stopped = true; cancelAnimationFrame(raf); window.removeEventListener("resize", onResize); } };
}
