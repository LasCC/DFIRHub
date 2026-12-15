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
  }

  void main() {
    vec2 pixel = vec2(gl_FragCoord.x, u_resolution.y - gl_FragCoord.y);
    float alpha = clamp(pattern(pixel / u_resolution, pixel / u_ratio) * u_intensity, 0.0, 1.0);
    gl_FragColor = vec4(u_color * alpha, alpha);
  }
`;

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

function createProgram(gl: WebGLRenderingContext): WebGLProgram | null {
  const vertex = compileShader(gl, gl.VERTEX_SHADER, VERTEX_SOURCE);
  const fragment = compileShader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SOURCE);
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
  const canvas = container.querySelector("canvas");
  const gl = canvas?.getContext("webgl", {
    alpha: true,
    antialias: false,
    premultipliedAlpha: true,
  });
  const program = gl ? createProgram(gl) : null;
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

  const canAnimate = () =>
    isVisible &&
    !document.hidden &&
    !reducedMotionQuery.matches &&
    !container.hasAttribute("data-paused");

  function tick(now: number) {
    frameHandle = 0;
    if (!canAnimate()) {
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
    if (canAnimate()) {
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

  const appearance = new MutationObserver(() => {
    applyTheme();
    schedule();
  });
  appearance.observe(document.documentElement, {
    attributeFilter: ["class"],
    attributes: true,
  });
  appearance.observe(container, { attributeFilter: ["data-paused"] });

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
    appearance.disconnect();
    visibility.disconnect();
    document.removeEventListener("visibilitychange", schedule);
    reducedMotionQuery.removeEventListener("change", schedule);
    gl.deleteBuffer(quad);
    gl.deleteProgram(program);
  };
}
