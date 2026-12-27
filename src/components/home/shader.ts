const MAX_PIXEL_RATIO = 1.5;
const FRAME_INTERVAL_MS = 1000 / 24;
const MAX_STEP_SECONDS = 0.1;
const EASE_RATE = 3.4;
const SETTLED = 0.002;
// The swell is flat at zero, so the still frame starts partway through it.
const START_SECONDS = 14;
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

  uniform vec2 u_size;
  uniform vec3 u_arc;
  uniform vec3 u_tint;
  uniform float u_focus;
  uniform float u_ratio;
  uniform float u_time;
  uniform float u_dark;

  const vec3 CREAM = vec3(1., .945, .87);

  float hash(vec2 p) {
    vec3 q = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973));
    q += dot(q, q.yzx + 33.33);
    return fract((q.x + q.y) * q.z);
  }

  // Warm tints share the brand hue, so they borrow red to keep the rim visible.
  float heat(vec3 c) {
    return clamp((c.r - c.b - .35) * 2.6, 0., 1.) * clamp((.78 - c.g) * 5., 0., 1.);
  }

  // Positions are in CSS pixels from the top center. u_arc holds the top, width
  // and height of the icon row, which sits on the horizon.
  void main() {
    vec2 p = vec2(gl_FragCoord.x, u_size.y * u_ratio - gl_FragCoord.y) / u_ratio;
    p.x -= u_size.x * .5;
    float g = hash(floor(p * max(u_ratio, 1.)) + 7.) - .5;

    float bend = u_arc.y * .75;
    float curve = sqrt(1. + p.x * p.x / (bend * bend));
    float swell = p.x * .0052 + u_time * .42;
    float horizon = u_arc.x + u_arc.z * (.85 + 2.15 * (curve - 1.));
    horizon += 7. * sin(swell) + 4. * sin(p.x * .011 - u_time * .3);
    float slope = u_arc.z * 2.15 * p.x / (bend * bend * curve) + .036 * cos(swell);
    float d = (horizon - p.y) / sqrt(1. + slope * slope);

    float along = exp(-pow(abs(p.x - u_focus) / (u_arc.y * .5), 2.));
    float wide = exp(-pow(abs(p.x - u_focus * .4) / (u_arc.y * 1.15), 2.));
    float power = .18 * wide + .82 * along;
    float reach = u_arc.z * (.45 + 1.05 * wide + .2 * sin(u_time * .3));
    float h = max(0., d + g * (3. + abs(d) * .55)) / reach;

    vec3 hot = mix(u_tint * .86, mix(CREAM, u_tint, .05), u_dark);
    vec3 far = mix(mix(u_tint, vec3(1.), .55), u_tint * u_tint * u_tint * .62 + u_tint * .05, u_dark);
    vec3 sky = mix(hot, mix(u_tint, CREAM, .35 * u_dark), smoothstep(.0, .07, h));
    sky = mix(sky, u_tint, smoothstep(.05, .2, h));
    sky = mix(sky, far, smoothstep(.16, .62, h));
    vec3 brand = mix(vec3(.957, .439, .173), vec3(1., .541, .271), u_dark);
    vec3 rim = mix(mix(u_tint, brand, .5), vec3(.75, .12, .2), .35 * heat(u_tint));

    float above = (1. - smoothstep(.45, 1.15, h)) * mix(.3, 1., power);
    float below = exp(-max(0., g * 9. - d) / (4. + 13. * wide)) * mix(.25, .95, power);
    float side = smoothstep(-1.2, 1.2, d);
    float alpha = mix(below, above, side) * (1. + g * .22) * mix(.88, 1., u_dark);
    alpha = clamp(alpha * (1. - smoothstep(.66, 1., p.y / u_size.y)), 0., 1.);
    gl_FragColor = vec4(clamp(mix(rim, sky, side), 0., 1.) * alpha, alpha);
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

export function startShaderBackground(
  container: HTMLElement,
  arc: HTMLElement
) {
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
    arc: gl.getUniformLocation(program, "u_arc"),
    dark: gl.getUniformLocation(program, "u_dark"),
    focus: gl.getUniformLocation(program, "u_focus"),
    ratio: gl.getUniformLocation(program, "u_ratio"),
    size: gl.getUniformLocation(program, "u_size"),
    time: gl.getUniformLocation(program, "u_time"),
    tint: gl.getUniformLocation(program, "u_tint"),
  };

  let frameHandle = 0;
  let lastFrameAt = 0;
  let elapsedSeconds = START_SECONDS;
  let running = false;
  // Red, green, blue and horizontal position of the light.
  let light: number[] = [];
  let target: number[] = [];

  const draw = () => {
    const isDark = document.documentElement.classList.contains("dark");
    const [red, green, blue, focus] = light;
    gl.uniform1f(uniforms.dark, isDark ? 1 : 0);
    gl.uniform3f(uniforms.tint, red, green, blue);
    gl.uniform1f(uniforms.focus, focus * arc.clientWidth);
    gl.uniform1f(uniforms.time, elapsedSeconds);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  };

  const resize = () => {
    const pixelRatio = Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO);
    const { clientWidth: width, clientHeight: height } = container;
    canvas.width = Math.max(1, Math.round(width * pixelRatio));
    canvas.height = Math.max(1, Math.round(height * pixelRatio));
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(uniforms.size, width, height);
    gl.uniform1f(uniforms.ratio, pixelRatio);
    const top =
      arc.getBoundingClientRect().top - container.getBoundingClientRect().top;
    gl.uniform3f(uniforms.arc, top, arc.clientWidth, arc.clientHeight);
  };

  resize();

  const isSettled = () =>
    target.every((value, index) => Math.abs(value - light[index]) < SETTLED);

  function tick(now: number) {
    const delta = now - lastFrameAt;
    if (delta >= FRAME_INTERVAL_MS) {
      const seconds = Math.min(delta / 1000, MAX_STEP_SECONDS);
      const ease = 1 - Math.exp(-seconds * EASE_RATE);
      light = light.map(
        (value, index) => value + (target[index] - value) * ease
      );
      if (running) {
        elapsedSeconds += seconds;
      }
      lastFrameAt = now;
      draw();
    }
    frameHandle = running || !isSettled() ? requestAnimationFrame(tick) : 0;
  }

  const start = () => {
    if (!frameHandle) {
      lastFrameAt = performance.now();
      frameHandle = requestAnimationFrame(tick);
    }
  };

  const size = new ResizeObserver(() => {
    resize();
    draw();
  });
  size.observe(container);
  size.observe(arc);

  const appearance = new MutationObserver(draw);
  appearance.observe(document.documentElement, {
    attributeFilter: ["class"],
    attributes: true,
  });

  return {
    /** Move the light to `position`, in widths of the icon row from its center. */
    highlight(color: string, position: number, animate: boolean) {
      target = [...rgb(color), position];
      if (animate && light.length > 0) {
        start();
      } else {
        light = target;
        draw();
      }
    },
    setRunning(enabled: boolean) {
      running = enabled;
      if (enabled) {
        start();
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
