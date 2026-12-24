const MAX_PIXEL_RATIO = 1.5;
const FRAME_INTERVAL_MS = 1000 / 24;
const FALLBACK_ACCENT: [number, number, number] = [1, 0.58, 0.37];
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
  uniform vec3 u_tint;
  uniform float u_focus;
  uniform float u_intensity;

  float hash(vec2 p) {
    vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
    q += dot(q, q.yzx + 33.33);
    return fract((q.x + q.y) * q.z);
  }

  // Sample a grid in the moving wave's coordinates so dots follow its curve.
  float ribbon(vec2 px, float phase, float pitch, float height) {
    float wave = height * (.135 * sin(phase) + .045 * sin(phase * 2.3));
    float spread = .91 + .23 * cos(phase + .5);
    vec2 grid = vec2(px.x, (px.y - wave) / spread) / pitch;
    vec2 cell = floor(grid + .5);
    float seed = hash(cell);
    float band = 1. - smoothstep(.0, .28, abs(cell.y) * pitch / height);
    float sparkle = smoothstep(.965, 1., seed);
    float radius = .43 + .82 * band + sparkle * 1.28;
    float point = 1. - smoothstep(radius - .5, radius + .45, length(grid - cell) * pitch);
    float shimmer = .5 + .5 * sin(u_time * 1.8 + seed * 42.);
    return point * (.07 + band * (.25 + .22 * seed) + sparkle * (.12 + .46 * shimmer));
  }

  void main() {
    vec2 uv = vec2(gl_FragCoord.x / u_resolution.x, 1. - gl_FragCoord.y / u_resolution.y);
    vec2 size = u_resolution / u_ratio;
    vec2 px = (uv - vec2(.5, .47)) * size;
    float t = u_time * .32;
    float x = px.x / size.y;
    float focus = 1. - smoothstep(.0, .26, abs(uv.x - u_focus));
    float near = ribbon(px + vec2(t * 23., 0.), x * 2.22 + t, 7., size.y);
    float far = ribbon(px + vec2(t * 12., 0.), x * 2.9 + 2.9 + t * .72, 5., size.y);
    vec3 color = mix(u_color, u_tint, .22 + .76 * focus);
    float strength = near + far * .56;
    float glow = exp(-40. * pow(abs(uv.y - .47), 2.)) * (.025 + .075 * focus);
    float alpha = min(1., (strength + glow) * u_intensity);
    gl_FragColor = vec4(color * alpha, alpha);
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
  gl.deleteShader(vertex);
  gl.deleteShader(fragment);
  return gl.getProgramParameter(program, gl.LINK_STATUS) ? program : null;
}

function rgb(raw: string): [number, number, number] {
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
    return;
  }
  container.dataset.ready = "";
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
    tint: gl.getUniformLocation(program, "u_tint"),
    focus: gl.getUniformLocation(program, "u_focus"),
    intensity: gl.getUniformLocation(program, "u_intensity"),
    resolution: gl.getUniformLocation(program, "u_resolution"),
    time: gl.getUniformLocation(program, "u_time"),
  };

  let frameHandle = 0;
  let lastFrameAt = 0;
  let elapsedSeconds = 0;

  const applyTheme = () => {
    const isDark = document.documentElement.classList.contains("dark");
    const accent = getComputedStyle(document.documentElement)
      .getPropertyValue("--console-accent")
      .trim();
    const [red, green, blue] = rgb(accent);
    gl.uniform3f(uniforms.color, red, green, blue);
    gl.uniform1f(uniforms.intensity, isDark ? 1 : 0.86);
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
    gl.uniform1f(uniforms.time, elapsedSeconds);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  };

  function tick(now: number) {
    const delta = now - lastFrameAt;
    if (delta >= FRAME_INTERVAL_MS) {
      elapsedSeconds += delta / 1000;
      lastFrameAt = now;
      draw();
    }
    frameHandle = requestAnimationFrame(tick);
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
    draw();
  });
  appearance.observe(document.documentElement, {
    attributeFilter: ["class"],
    attributes: true,
  });

  return {
    highlight(color: string, position: number) {
      gl.uniform3f(uniforms.tint, ...rgb(color));
      gl.uniform1f(uniforms.focus, position);
      draw();
    },
    setRunning(enabled: boolean) {
      if (enabled && !frameHandle) {
        lastFrameAt = performance.now();
        frameHandle = requestAnimationFrame(tick);
      } else if (!enabled) {
        cancelAnimationFrame(frameHandle);
        frameHandle = 0;
      }
    },
    stop() {
      cancelAnimationFrame(frameHandle);
      size.disconnect();
      appearance.disconnect();
      gl.deleteBuffer(quad);
      gl.deleteProgram(program);
    },
  };
}
