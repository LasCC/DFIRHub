import type { Design } from "./designs";

const MAX_PIXEL_RATIO = 1.5;
const FRAME_INTERVAL_MS = 1000 / 24;
const STILL_FRAME_SECONDS = 2;
const FALLBACK_ACCENT: [number, number, number] = [0.2, 0.83, 0.6];
const ACCENT_HEX_PATTERN =
  /^#(?<red>[0-9a-f]{2})(?<green>[0-9a-f]{2})(?<blue>[0-9a-f]{2})$/iu;

const VERTEX_SOURCE = `
  attribute vec2 a_position;
  void main() {
    gl_Position = vec4(a_position, 0.0, 1.0);
  }
`;

const FRAGMENT_SOURCE = `
  #ifdef GL_FRAGMENT_PRECISION_HIGH
  precision highp float;
  #else
  precision mediump float;
  #endif

  uniform vec2 u_resolution;
  uniform float u_time;
  uniform float u_ratio;
  uniform vec3 u_color;
  uniform float u_intensity;

  float hash(vec2 p) {
    vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
    q += dot(q, q.yzx + 33.33);
    return fract((q.x + q.y) * q.z);
  }

  float pattern(vec2 uv, vec2 px);

  void main() {
    vec2 pixel = vec2(gl_FragCoord.x, u_resolution.y - gl_FragCoord.y);
    float alpha = clamp(pattern(pixel / u_resolution, pixel / u_ratio) * u_intensity, 0.0, 1.0);
    gl_FragColor = vec4(u_color * alpha, alpha);
  }
`;

// Compile only the current field. px is in CSS pixels, uv spans the hero.
const patterns: Record<Design, string> = {
  trace: `
    float pattern(vec2 uv, vec2 px) {
      vec2 cell = floor(px / 8.0);
      vec2 p = abs(mod(px, 8.0) - 4.0);
      float seed = hash(cell);
      float ring = length((uv - .5) * vec2(1.7, 1.0));
      float glow = .5 + .5 * sin(u_time * 1.7 - ring * 18.0 + seed * 12.0);
      float scatter = smoothstep(.91, 1.0, seed) * smoothstep(.15, .34, ring);
      float size = .75 + 2.0 * scatter;
      float dot = 1.0 - smoothstep(size-.6, size+.3, max(p.x, p.y));
      return dot * (.22 + scatter * (.24 + .74 * glow));
    }`,
  signal: `
    float pattern(vec2 uv, vec2 px) {
      float t = u_time * .35;
      float x = uv.x * 10.0;
      float y = uv.y - .77 + .22 * cos(x * .68 - .5) + .051 * sin(1.65*x + t);
      float depth = .07 + .24 * pow(abs(uv.x - .5)*2.0, 1.5);
      float phase = y / depth;
      float curve = phase + .34 * sin(phase * 2.0 + x + t);
      float line = abs(fract(curve * 13.0) - .5);
      float dots = abs(fract(px.x * .21 + t) - .5);
      float particle = 1.0 - smoothstep(.05, .34, length(vec2(line, dots)));
      float band = exp(-1.5 * phase * phase);
      return band * (.092 + .85 * particle + .12 * (1.0 - smoothstep(.0, .22, line)));
    }`,
  casebook: `
    float pattern(vec2 uv, vec2 px) {
      vec2 p = px / 18.0;
      float row = floor(p.y);
      float seed = hash(vec2(row, 2.0));
      float offset = fract(p.x * .024 + seed - u_time * .07);
      float pulse = exp(-offset * 6.0);
      float d = length(fract(p)-.5);
      float trace = 1.0 - smoothstep(.0, .058, abs(fract(p.y)-.5));
      return (.1 + pulse * .85) * ((1.0-smoothstep(.04, .1, d)) + trace * .25);
    }`,
  console: `
    float pattern(vec2 uv, vec2 px) {
      vec2 block = floor(px / vec2(7.0, 12.0));
      vec2 p = abs(fract(px / vec2(7.0, 12.0)) - .5);
      float lane = hash(vec2(block.x, 11.0));
      float head = fract(uv.y - u_time * (.045 + lane * .07) + lane);
      float fragment = step(.53, hash(block)) * (1.0 - smoothstep(.24, .38, max(p.x,p.y)));
      return (.09 + .65 * exp((head-1.0)*7.0)) * fragment;
    }`,
  atlas: `
    float pattern(vec2 uv, vec2 px) {
      vec2 p = (uv - vec2(.76,.49)) * vec2(8.0, 3.2);
      float t = u_time * .18;
      p.x += .3 * sin(p.y * 1.8 + t) + .15 * cos(p.y * 3.0 - t);
      p.y += .18 * sin(p.x * 2.3 - t);
      float height = length(p) + .17 * sin(p.x * 3.0 + t) * sin(p.y * 3.0);
      float level = height * 10.0;
      float line = abs(fract(level) - .5);
      float major = step(3.0, mod(level, 4.0));
      float contour = (1.0 - smoothstep(.01, .1, line)) * (.35 + .45 * major);
      return (contour + .08) * (1.0 - smoothstep(.75, 2.5, height));
    }`,
};

function compileShader(
  gl: WebGLRenderingContext,
  type: number,
  source: string
): WebGLShader | null {
  const shader = gl.createShader(type);
  if (!shader) {
    return null;
  }
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  return gl.getShaderParameter(shader, gl.COMPILE_STATUS) ? shader : null;
}

function createProgram(
  gl: WebGLRenderingContext,
  design: Design
): WebGLProgram | null {
  const vertex = compileShader(gl, gl.VERTEX_SHADER, VERTEX_SOURCE);
  const fragment = compileShader(
    gl,
    gl.FRAGMENT_SHADER,
    FRAGMENT_SOURCE + patterns[design]
  );
  const program = gl.createProgram();
  if (!(vertex && fragment && program)) {
    return null;
  }
  gl.attachShader(program, vertex);
  gl.attachShader(program, fragment);
  gl.linkProgram(program);
  return gl.getProgramParameter(program, gl.LINK_STATUS) ? program : null;
}

function readAccentColor(): [number, number, number] {
  const raw = getComputedStyle(document.documentElement)
    .getPropertyValue("--console-accent")
    .trim();
  const match = ACCENT_HEX_PATTERN.exec(raw)?.groups;
  if (!match) {
    return FALLBACK_ACCENT;
  }
  return [
    Number.parseInt(match.red, 16) / 255,
    Number.parseInt(match.green, 16) / 255,
    Number.parseInt(match.blue, 16) / 255,
  ];
}

export function startShaderBackground(container: HTMLElement) {
  const design = container.dataset.pattern as Design;
  const canvas = container.querySelector("canvas");
  const gl = canvas?.getContext("webgl", {
    alpha: true,
    antialias: false,
    premultipliedAlpha: true,
  });
  const program = gl ? createProgram(gl, design) : null;
  if (!(canvas && gl && program)) {
    container.dataset.fallback = "";
    return;
  }
  const quad = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, quad);
  gl.bufferData(
    gl.ARRAY_BUFFER,
    new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]),
    gl.STATIC_DRAW
  );
  const positionLocation = gl.getAttribLocation(program, "a_position");
  gl.enableVertexAttribArray(positionLocation);
  gl.vertexAttribPointer(positionLocation, 2, gl.FLOAT, false, 0, 0);
  gl.useProgram(program);
  gl.clearColor(0, 0, 0, 0);

  const uniforms = {
    ratio: gl.getUniformLocation(program, "u_ratio"),
    color: gl.getUniformLocation(program, "u_color"),
    intensity: gl.getUniformLocation(program, "u_intensity"),
    resolution: gl.getUniformLocation(program, "u_resolution"),
    time: gl.getUniformLocation(program, "u_time"),
  };

  const reducedMotionQuery = window.matchMedia(
    "(prefers-reduced-motion: reduce)"
  );
  let isVisible = true;
  let frameHandle = 0;
  let lastFrameAt = 0;
  let elapsedSeconds = 0;

  const applyTheme = () => {
    const isDark = document.documentElement.classList.contains("dark");
    const [red, green, blue] = readAccentColor();
    gl.uniform3f(uniforms.color, red, green, blue);
    gl.uniform1f(uniforms.intensity, isDark ? 1 : 0.75);
  };

  const resize = () => {
    const pixelRatio = Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO);
    const width = Math.max(1, Math.round(container.clientWidth * pixelRatio));
    const height = Math.max(1, Math.round(container.clientHeight * pixelRatio));
    canvas.width = width;
    canvas.height = height;
    gl.viewport(0, 0, width, height);
    gl.uniform2f(uniforms.resolution, width, height);
    gl.uniform1f(uniforms.ratio, pixelRatio);
  };

  const draw = () => {
    const isStill = reducedMotionQuery.matches;
    gl.uniform1f(uniforms.time, isStill ? STILL_FRAME_SECONDS : elapsedSeconds);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  };

  function tick(now: number) {
    frameHandle = 0;
    if (!isVisible || document.hidden || reducedMotionQuery.matches) {
      return;
    }
    if (lastFrameAt === 0) {
      lastFrameAt = now;
    }
    const delta = now - lastFrameAt;
    if (delta >= FRAME_INTERVAL_MS) {
      elapsedSeconds += delta / 1000;
      lastFrameAt = now;
      draw();
    }
    frameHandle = requestAnimationFrame(tick);
  }

  function schedule() {
    if (frameHandle !== 0) {
      return;
    }
    lastFrameAt = 0;
    draw();
    if (isVisible && !document.hidden && !reducedMotionQuery.matches) {
      frameHandle = requestAnimationFrame(tick);
    }
  }

  applyTheme();
  resize();

  const size = new ResizeObserver(() => {
    resize();
    draw();
  });
  size.observe(container);

  const theme = new MutationObserver(() => {
    applyTheme();
    draw();
  });
  theme.observe(document.documentElement, {
    attributeFilter: ["class"],
    attributes: true,
  });

  const visibility = new IntersectionObserver(([entry]) => {
    isVisible = entry.isIntersecting;
    schedule();
  });
  visibility.observe(container);

  document.addEventListener("visibilitychange", schedule);
  reducedMotionQuery.addEventListener("change", schedule);

  schedule();

  return () => {
    cancelAnimationFrame(frameHandle);
    size.disconnect();
    theme.disconnect();
    visibility.disconnect();
    document.removeEventListener("visibilitychange", schedule);
    reducedMotionQuery.removeEventListener("change", schedule);
    gl.deleteBuffer(quad);
    gl.deleteProgram(program);
  };
}
