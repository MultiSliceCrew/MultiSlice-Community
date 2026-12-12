import { still as stillQuery } from './settings.js';
const VERTEX = `attribute vec2 aPosition;
void main()
{
  gl_Position = vec4(aPosition, 0.0, 1.0);
}`;

const FRAGMENT = `#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif

uniform float uTime;
uniform float uPulse;
uniform vec2 uResolution;

float hash(vec2 p)
{
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float noise(vec2 p)
{
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = hash(i);
  float b = hash(i + vec2(1.0, 0.0));
  float c = hash(i + vec2(0.0, 1.0));
  float d = hash(i + vec2(1.0, 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}

float fbm(vec2 p)
{
  float value = 0.0;
  float amplitude = 0.5;
  for (int i = 0; i < 4; i++)
  {
    value += amplitude * noise(p);
    p = p * 2.03 + vec2(1.7, 9.2);
    amplitude *= 0.5;
  }
  return value;
}

vec3 stars(vec2 uv, float scale, float time)
{
  vec2 grid = uv * scale;
  vec2 id = floor(grid);
  vec2 cell = fract(grid) - 0.5;
  float seed = hash(id);
  if (seed < 0.9) return vec3(0.0);
  vec2 jitter = vec2(hash(id + 3.1), hash(id + 7.7)) - 0.5;
  float dist = length(cell - jitter * 0.7);
  float twinkle = 0.55 + 0.45 * sin(time * (1.5 + seed * 4.0) + seed * 40.0);
  float glow = smoothstep(0.12, 0.0, dist) * twinkle;
  return glow * mix(vec3(0.85, 0.7, 1.0), vec3(1.0), seed);
}

void main()
{
  vec2 uv = gl_FragCoord.xy / uResolution;
  uv.y = 1.0 - uv.y;
  float aspect = uResolution.x / max(uResolution.y, 1.0);
  vec2 p = (uv - vec2(0.5, 0.5)) * vec2(aspect, 1.0);
  float t = uTime * 0.06;
  float radius = length(p);
  float angle = atan(p.y, p.x);
  float swirl = angle + radius * 2.4 - t * 2.0;
  vec2 q = vec2(cos(swirl), sin(swirl)) * radius;
  float cloud = fbm(q * 2.5 + vec2(t, -t * 0.7));
  float detail = fbm(q * 5.0 - vec2(t * 1.3, t * 0.4) + cloud);
  float arms = pow(0.5 + 0.5 * sin(swirl * 2.0 + cloud * 3.0), 3.0);
  float fade = 1.0 - smoothstep(0.0, 1.35, radius);
  vec3 color = vec3(0.03, 0.01, 0.08);
  color += vec3(0.42, 0.12, 0.82) * cloud * (0.55 + arms * 0.8) * fade;
  color += mix(vec3(0.25, 0.42, 1.0), vec3(0.95, 0.35, 0.95), detail) * detail * detail * arms * 0.75 * fade;
  color += vec3(1.0, 0.8, 1.0) * exp(-radius * 3.4) * (0.55 + uPulse * 0.5);
  vec2 field = uv * vec2(max(aspect, 1.0), max(1.0 / aspect, 1.0));
  color += stars(field + vec2(t * 0.25, 0.0), 55.0, uTime);
  color += stars(field - vec2(t * 0.12, 0.0), 110.0, uTime * 1.3) * 0.6;
  color *= 1.0 + uPulse * 0.2;
  color *= 1.0 - smoothstep(0.65, 1.45, radius) * 0.85;
  gl_FragColor = vec4(color, 1.0);
}`;

const MAX_PIXELS = 1100;

function compile(gl, type, source) {
  const shader = gl.createShader(type);
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

class Galaxy {
  constructor(canvas, gl) {
    this.canvas = canvas;
    this.gl = gl;
    this.time = Math.random() * 60;
    this.pulse = 0;
    this.still = stillQuery;
    this.dirty = true;
    const vertex = compile(gl, gl.VERTEX_SHADER, VERTEX);
    const fragment = compile(gl, gl.FRAGMENT_SHADER, FRAGMENT);
    if (!vertex || !fragment) throw new Error('shader');
    const program = gl.createProgram();
    gl.attachShader(program, vertex);
    gl.attachShader(program, fragment);
    gl.bindAttribLocation(program, 0, 'aPosition');
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error('program');
    gl.useProgram(program);
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    this.uTime = gl.getUniformLocation(program, 'uTime');
    this.uPulse = gl.getUniformLocation(program, 'uPulse');
    this.uResolution = gl.getUniformLocation(program, 'uResolution');
    this.resize();
    addEventListener('resize', () => this.resize());
    screen.orientation?.addEventListener?.('change', () => this.resize());
    canvas.addEventListener('webglcontextlost', (event) => event.preventDefault());
    canvas.addEventListener('webglcontextrestored', () => location.reload());
  }

  resize() {
    const width = Math.max(1, innerWidth);
    const height = Math.max(1, innerHeight);
    const scale = Math.min(1, MAX_PIXELS / Math.max(width, height), devicePixelRatio || 1);
    const w = Math.max(1, Math.round(width * scale));
    const h = Math.max(1, Math.round(height * scale));
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
      this.gl.viewport(0, 0, w, h);
      this.gl.uniform2f(this.uResolution, w, h);
    }
    this.dirty = true;
  }

  beat() {
    if (!this.still.matches) this.pulse = 1;
  }

  update(delta) {
    if (document.hidden) return;
    if (this.still.matches) {
      if (!this.dirty) return;
    } else {
      this.time += delta;
      if (this.pulse > 0) this.pulse = Math.max(0, this.pulse - delta * 2.5);
    }
    this.dirty = false;
    const gl = this.gl;
    gl.uniform1f(this.uTime, this.time);
    gl.uniform1f(this.uPulse, this.pulse);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
}

let galaxy = null;

export function mountGalaxy() {
  if (galaxy) return galaxy;
  const canvas = document.createElement('canvas');
  canvas.className = 'galaxy';
  canvas.setAttribute('aria-hidden', 'true');
  document.body.prepend(canvas);
  const gl = canvas.getContext('webgl', { alpha: false, antialias: false, depth: false, powerPreference: 'low-power' });
  if (!gl) {
    canvas.remove();
    document.documentElement.classList.add('no-galaxy');
    return null;
  }
  try {
    galaxy = new Galaxy(canvas, gl);
  } catch {
    canvas.remove();
    document.documentElement.classList.add('no-galaxy');
    return null;
  }
  return galaxy;
}

export function updateGalaxy(delta) {
  galaxy?.update(delta);
}

export function pulseGalaxy() {
  galaxy?.beat();
}
