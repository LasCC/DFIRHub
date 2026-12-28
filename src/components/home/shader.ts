const MAX_PIXEL_RATIO = 1.5;
const FRAME_INTERVAL_MS = 1000 / 24;
const MAX_STEP_SECONDS = 0.1;
const EASE_RATE = 5;
const SETTLED = 0.002;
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
  uniform vec3 u_secondary;
  uniform float u_focus;
  uniform float u_ratio;
  uniform float u_time;
  uniform float u_dark;

  float hash(vec2 p) {
    vec3 q = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973));
    q += dot(q, q.yzx + 33.33);
    return fract((q.x + q.y) * q.z);
  }

  float peak(float distance, float width) {
    float v = distance / width;
    return exp(-v * v);
  }

  // Add colored light on graphite and subtract the opposite channels on ivory.
  vec3 pigment(vec3 tint) {
    vec3 rich = tint * mix(vec3(1.), tint, .76);
    vec3 ink = 1. - .96 * tint * mix(vec3(1.), tint, .33);
    return mix(ink, rich, u_dark);
  }

  void main() {
    // Measure against the icon row, including its taller proportions on phones.
    vec2 p = gl_FragCoord.xy / u_ratio;
    float x = .65 * (p.x - u_size.x * .5) / u_arc.y;
    float y = .122 * (u_size.y - p.y - u_arc.x) / u_arc.z + .09;
    float focus = .65 * u_focus;
    float bend = .65 * .75;
    float curve = sqrt(1. + x * x / (bend * bend));
    float horizon = .204 + .122 * 2.15 * (curve - 1.) + .002 * sin(x * 9. + u_time * .4);
    float slope = .122 * 2.15 * x / (bend * bend * curve);
    float d = (horizon - y) / sqrt(1. + slope * slope);
    if (d < -.04 || abs(x) > .54) {
      gl_FragColor = vec4(0.);
      return;
    }

    // Each band drifts at a different speed. Keep the grain still between frames.
    float g = hash(floor(gl_FragCoord.xy) + 7.) - .5;
    float haze = max(d, 0.) + g * .002;
    float wave = sin(x * 15. + u_time * .42)
      + .47 * sin(x * 33. - u_time * .27 + .9) + .25 * sin(x * 55. + u_time * .29);
    float ribbons = 1. + .21 * sin(x * 57. - y * 12. - u_time * .35)
      + .14 * sin(x * 102. + d * 23. + u_time * .56);
    float height = .11 + .033 * wave;
    float strength = .16 + .62 * peak(x - focus, .349);
    float primary = smoothstep(-.17, .23, focus - x + .045 * wave);
    vec3 band = mix(pigment(u_secondary), pigment(u_tint), primary);
    vec3 glow = band * (.4 * peak(haze, .137) + .61 * ribbons * peak(haze, height * .65))
      * smoothstep(-.002, .002, d) * strength;

    float drift = .16 * sin(u_time * .46 - .4);
    vec3 rim = mix(1. - .98 * u_tint, mix(u_tint, vec3(1.), .3), u_dark);
    vec3 core = mix(1. - .98 * u_tint * u_tint, mix(u_tint, vec3(1.), .8), u_dark);
    glow += rim * (.49 * peak(d, .011) + .38 * peak(d, .002)) * peak(x - focus, .385);
    glow += core * .29 * peak(d, .0017) * (.3 + peak(x - focus - drift, .285));
    glow *= (1. + g * .27) * (1. - smoothstep(.365, .537, abs(x)))
      * mix(.45, 1., smoothstep(.002, .059, y));
    glow += g * .037 * smoothstep(.012, .29, max(max(glow.r, glow.g), glow.b));

    // Premultiply so the glow fades into the actual page color at the edges.
    glow = clamp(glow * mix(.72, 1., u_dark), 0., 1.);
    float alpha = max(max(glow.r, glow.g), glow.b);
    gl_FragColor = vec4(mix(alpha - glow, glow, u_dark), alpha);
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
    secondary: gl.getUniformLocation(program, "u_secondary"),
    time: gl.getUniformLocation(program, "u_time"),
    tint: gl.getUniformLocation(program, "u_tint"),
  };

  let frameHandle = 0;
  let lastFrameAt = 0;
  let elapsedSeconds = 0;
  let running = false;
  // Both RGB tints and the horizontal position follow the same easing curve.
  let light: number[] = [];
  let target: number[] = [];

  const draw = () => {
    const isDark = document.documentElement.classList.contains("dark");
    const [red, green, blue, red2, green2, blue2, focus] = light;
    gl.uniform1f(uniforms.dark, isDark ? 1 : 0);
    gl.uniform3f(uniforms.tint, red, green, blue);
    gl.uniform3f(uniforms.secondary, red2, green2, blue2);
    gl.uniform1f(uniforms.focus, focus);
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
    highlight(
      color: string,
      secondary: string,
      position: number,
      animate: boolean
    ) {
      target = [...rgb(color), ...rgb(secondary), position];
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
