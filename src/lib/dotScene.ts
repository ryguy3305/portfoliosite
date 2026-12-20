// Plays the start page's scene: white dots spread out from the blossoms until they cover the photo, then take on its colors.
// scene-dots.png has one pixel per dot: black = dark until the color arrives, gray = blossom dot (lit from the start), white = scene dot.
// Its green channel is the blossom dot's brightness.
// SIZE is the photo in pixels; dots are PITCH apart starting at ORIGIN, matching tree-dots.svg.
const VERTEX = `#version 300 es
in vec2 corner;
out vec2 uv;
void main() { uv = vec2(corner.x, 1.0 - corner.y); gl_Position = vec4(corner * 2.0 - 1.0, 0.0, 1.0); }`;

const FRAGMENT = `#version 300 es
precision highp float;
precision highp sampler2D;
const vec2 SIZE = vec2(1959.0, 1306.0), ORIGIN = vec2(-3.0, -1.4), TREE = vec2(982.0, 777.0);
const float PITCH = 3.4;
uniform sampler2D photo, dots;
uniform float time, pixel;
in vec2 uv;
out vec4 outColor;
float rand(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
void main() {
  vec2 p = (uv * SIZE - ORIGIN) / PITCH;
  vec2 cell = floor(p);
  vec2 center = ORIGIN + (cell + 0.5) * PITCH;
  vec2 mark = texelFetch(dots, ivec2(cell), 0).rg;
  float kind = mark.r;
  float far = distance(center, TREE) / 1500.0;
  float lit = kind > 0.4 && kind < 0.6 ? 1.0 : smoothstep(0.0, 0.25, time - far * 1.7 - rand(cell) * 0.45);
  float tint = smoothstep(0.0, 0.7, time - 2.4 - far * 1.2 - rand(cell + 9.0) * 0.4);
  vec3 color = mix(vec3(0.91, 0.902, 0.89), textureLod(photo, center / SIZE, 1.8).rgb, tint);
  float shape = 1.0 - smoothstep(0.39 - pixel, 0.39 + pixel, distance(p, cell + 0.5));
  float alpha = shape * max(kind > 0.4 ? lit * mark.g : 0.0, tint);
  outColor = vec4(color * alpha, alpha);
}`;

const DURATION = 5.2; // seconds until the last dot has its color

const load = async (src: string) => {
  const img = new Image();
  img.src = src;
  await img.decode();
  return img;
};

// Starts the scene once its images are ready. `done` resolves when the last dot has its color; `skip` jumps there, as does `finished`.
export async function playDotScene(canvas: HTMLCanvasElement, finished = false) {
  const [photo, dots] = await Promise.all([load("/start/tree.webp"), load("/start/scene-dots.png")]);
  const gl = canvas.getContext("webgl2");
  if (!gl) return { done: Promise.resolve(), skip: () => {} };
  const box = canvas.getBoundingClientRect();
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(box.width * dpr);
  canvas.height = Math.round(box.height * dpr);
  gl.viewport(0, 0, canvas.width, canvas.height);

  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  gl.useProgram(program);

  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
  const corner = gl.getAttribLocation(program, "corner");
  gl.enableVertexAttribArray(corner);
  gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0);

  [photo, dots].forEach((img, unit) => {
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
    gl.generateMipmap(gl.TEXTURE_2D);
  });
  gl.uniform1i(gl.getUniformLocation(program, "photo"), 0);
  gl.uniform1i(gl.getUniformLocation(program, "dots"), 1);
  gl.uniform1f(gl.getUniformLocation(program, "pixel"), Math.min(0.2, (0.6 * 1959) / 3.4 / canvas.width));
  const time = gl.getUniformLocation(program, "time");

  const draw = (seconds: number) => {
    gl.uniform1f(time, seconds);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  };
  let skipped = finished || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const done = new Promise<void>(resolve => {
    const start = performance.now();
    const frame = (now: number) => {
      const seconds = skipped ? DURATION : Math.min(Math.max(0, now - start) / 1000, DURATION);
      draw(seconds);
      if (seconds === DURATION) resolve();
      else if (canvas.isConnected) requestAnimationFrame(frame);
    };
    frame(start);
  });
  return { done, skip: () => { skipped = true; } };
}
