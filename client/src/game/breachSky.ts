// The Breach run's sky, drawn first into the dungeons' scene's pass under everything else: one full-screen triangle
// that reads the sky's uniform (the run's colours, `runSky`) and paints the run's air (`run_air`, which the run's far
// pieces fade into), a deck of smoke turning slowly overhead and lit from below by a fire far off, black torn shapes
// on the horizon, and embers rising and ash falling through it all.
import { inverted } from '../cinema/inverted.ts';
import { REVERSED_DEPTH } from '../editor/orbit.ts';
import { BUFFER_USAGE, type Gpu } from '../gpu.ts';
import { motionReduced } from '../plus/kit.ts';
import { SAMPLES } from '../water/waterView.ts';
import { NOISE_CELLS, SKY_WGSL, skyUniformFor } from '../sky/skyUniform.ts';

/** How long the smoke takes to turn once about the zenith, seconds: the embers, the ash and the fires' sway repeat on
 *  it too. */
export const RUN_TURN_S = 1200;
/** How long the smoke's churn takes to cross the noise's whole repeat, seconds: about a fiftieth of a cell a second. */
export const RUN_CHURN_S = 51_200;

/** The horizon's shapes, display values: the near crags and spires, and the far range a shade lighter. Black against
 *  the burning band above the horizon line; under it they fade into the run's air. */
export const RUN_SHAPE = [0.012, 0.005, 0.005] as const;
export const RUN_SHAPE_FAR = [0.018, 0.007, 0.007] as const;
/** The smoke's own colour, display values: its masses are this at the horizon and seven tenths of it overhead. */
export const RUN_SMOKE = [0.075, 0.02, 0.017] as const;

export const BREACH_SKY_WGSL = /* wgsl */ `
${SKY_WGSL}
struct RunView {
  to_eye: mat4x4f,
  // x: seconds into the smoke's turn; y: how far it has turned, radians; z: seconds into its churn.
  clock: vec4f,
}
@group(0) @binding(0) var<uniform> run: RunView;

const TURN_S = ${RUN_TURN_S}.0;
const SMOKE = vec3f(${RUN_SMOKE.join(', ')});
const SHAPE = vec3f(${RUN_SHAPE.join(', ')});
const SHAPE_FAR = vec3f(${RUN_SHAPE_FAR.join(', ')});
// How far the smoke's arms wind round the point overhead, radians, from the horizon to the zenith.
const SWIRL = 2.2;
const EMBER = vec3f(1.0, 0.42, 0.08);
const ASH = vec3f(0.32, 0.27, 0.25);

struct Out { @builtin(position) position: vec4f, @location(0) clip: vec2f }

@vertex fn breach_sky_vertex(@builtin(vertex_index) index: u32) -> Out {
  let corner = vec2f(f32((index << 1u) & 2u), f32(index & 2u)) * 2.0 - 1.0;
  var out: Out;
  out.position = vec4f(corner, 0.0, 1.0);
  out.clip = corner;
  return out;
}

fn run_hash(cell: vec2u) -> f32 {
  var hash = (cell.x * 0x8da6b343u) ^ (cell.y * 0xd8163841u);
  hash = (hash ^ (hash >> 15u)) * 0x2c1b3c6du;
  return f32(hash ^ (hash >> 12u)) / 4294967296.0;
}

// The smoke's thickness at a place on its plane, three octaves churning against each other.
fn run_smoke(at: vec2f, churn: vec2f) -> f32 {
  return 0.5 * sky_noise(at + churn) + 0.3 * sky_noise(at * 2.1 - churn * 2.0 + vec2f(13.0, 7.0))
    + 0.2 * sky_noise(at * 4.3 + churn * 3.0 + vec2f(5.0, 29.0));
}

// How high a range's tops stand along a bearing, read round a circle of the noise so it never shows a seam: torn
// peaks (a ridged octave) roughened by a finer one.
fn run_ridge(bearing: f32, scale: f32, seed: vec2f) -> f32 {
  let ring = vec2f(cos(bearing), sin(bearing)) * scale + seed;
  let torn = 1.0 - abs(2.0 * sky_noise(ring) - 1.0);
  return torn * torn * 0.75 + sky_noise(ring * 3.7 + vec2f(11.0, 3.0)) * 0.25;
}

// A few tall spires among the near crags: of 90 slots round the horizon, about one in eight holds one.
fn run_spire(bearing: f32) -> f32 {
  let slots = 90.0;
  let at = bearing / 6.2831853 * slots;
  let slot = u32((i32(floor(at)) % 90 + 90) % 90);
  let pick = run_hash(vec2u(slot, 71u));
  if pick < 0.875 { return -1.0; }
  let across = abs(fract(at) - 0.5) * 2.0 / (0.25 + 0.3 * run_hash(vec2u(slot, 5u)));
  return 0.03 + (0.07 + 0.11 * run_hash(vec2u(slot, 9u))) * (1.0 - across);
}

// Specks drifting in square cells over the sky's bearing and height, 'rows' cells to a quarter turn, moving 'speed'
// rows a second (rising when it is positive); each cell holds a speck by 'share', swaying and twinkling. The rows
// repeat every 240 and the clock every TURN_S, which moves a whole number of rows, so nothing jumps as it wraps.
fn run_specks(bearing: f32, up: f32, rows: f32, speed: f32, share: f32, seed: u32) -> f32 {
  let columns = rows * 4.0;
  let at = vec2f(bearing / 6.2831853 * columns, up * rows / 1.5708 - run.clock.x * speed);
  // Across the bearing's seam due south at.x leaps a whole turn of columns: its width is read from the seam's far side
  // there, so no column of whole lit cells runs up it.
  let across = min(fwidth(at.x), fwidth(fract(at.x / columns + 0.5) * columns));
  let size = length(vec2f(across, fwidth(at.y)));
  let cell = vec2i(floor(at));
  let wrapped = vec2u(u32((cell.x % i32(columns) + i32(columns)) % i32(columns)), u32((cell.y % 240 + 240) % 240));
  let pick = run_hash(wrapped + vec2u(seed, 0u));
  if pick > share { return 0.0; }
  let wander = vec2f(run_hash(wrapped + vec2u(7u, seed)), run_hash(wrapped + vec2u(seed, 13u)));
  let phase = pick / share * 6.2831853;
  let sway = sin(run.clock.x * 0.6 * 6.2831853 / 6.0 + phase) * 0.15;
  let centre = vec2f(0.2 + 0.6 * wander.x + sway, 0.2 + 0.6 * wander.y);
  let far = length(fract(at) - centre);
  let twinkle = 0.55 + 0.45 * sin(run.clock.x * 6.2831853 / 2.0 + phase * 7.0);
  // Each its own size and brightness, so they never read as an even pattern.
  let own = run_hash(wrapped + vec2u(seed, 31u));
  let radius = 0.012 + 0.03 * own * own;
  return (1.0 - smoothstep(radius, radius + 1.5 * size, far)) * twinkle * (0.3 + 0.7 * own);
}

@fragment fn breach_sky_fragment(in: Out) -> @location(0) vec4f {
  let point = run.to_eye * vec4f(in.clip, 1.0, 1.0);
  let dir = normalize(point.xyz / point.w);
  let up = dir.z;
  // Nudged off the zenith and nadir, where the bearing has none.
  let level = dir.xy + vec2f(1e-6, 0.0);
  let bearing = atan2(level.x, -level.y);
  // Above the horizon line only: at and under it the sky is the run's air exactly, which the far pieces fade into.
  let above = smoothstep(0.0, 0.02, up);
  let churn = vec2f(1.0, 1.0) * (run.clock.z / ${RUN_CHURN_S}.0 * ${NOISE_CELLS}.0);
  var colour = run_air(dir);
  // The far fires breathe along the horizon, slowly, one bearing at a time.
  let fires = 0.82 + 0.3 * sky_noise(vec2f(cos(bearing), sin(bearing)) * 5.0 + churn + vec2f(60.0, 0.0));
  colour *= mix(1.0, fires, exp(-up * 7.0) * above);
  // The deck of smoke overhead: heavy dark masses wound in a vortex round the point overhead, the whole of it turning;
  // through its gaps the fire's glow, and each mass lit by it on the face turned out toward it and along its edges,
  // darker toward the zenith but never black.
  if up > 0.0 {
    let deck = smoothstep(0.02, 0.2, up);
    // From the zenith (0) to the horizon (1), by the eye's angle from straight up.
    let out = acos(min(up, 1.0)) / 1.5707963;
    let angle = atan2(level.y, level.x) + run.clock.y + SWIRL * (1.0 - out) * (1.0 - out);
    let round = vec2f(cos(angle), sin(angle)) * out * 5.0;
    // Torn at the edges: the place pulled about by a finer noise, so a mass's edge frays where the plain octaves are soft.
    let pull = vec2f(sky_noise(round * 3.3 + churn * 2.0 + vec2f(31.0, 7.0)), sky_noise(round * 3.3 - churn * 2.0 + vec2f(3.0, 47.0)));
    let place = round + (pull - 0.5) * 0.45;
    let smoke = run_smoke(place, churn);
    // A little farther out, toward the fire: where the smoke thins that way, the face here is turned to it.
    let beyond = run_smoke(place * 1.05, churn);
    let thick = smoothstep(0.45, 0.57, smoke);
    let facing = clamp((smoke - beyond) * 9.0 + 0.1, 0.0, 1.0);
    let rim = 4.0 * thick * (1.0 - thick);
    let fire = sky_state.horizon.rgb * (0.25 + 0.75 * exp(-up * 1.8));
    colour += fire * 0.5 * (1.0 - thick) * deck;
    let mass = SMOKE * (0.7 + 0.3 * out) + fire * (0.7 * facing * thick + 0.6 * rim);
    colour = mix(colour, mass, thick * deck);
  }
  // Black torn shapes on the horizon: a far range, nearer crags and spires before it.
  // Lifted clear of the haze over the horizon line, so each stands black above it.
  let far_top = 0.035 + 0.055 * run_ridge(bearing, 12.0, vec2f(40.0, 40.0));
  let near_top = max(0.03 + 0.075 * pow(run_ridge(bearing, 6.0, vec2f(90.0, 10.0)), 2.0), run_spire(bearing));
  let edge = fwidth(up) * 1.5;
  // Black above a short band over the horizon line, a thin rim of the fire's light along each top; their feet are lost
  // in the glowing haze, the run's air, so a far piece faded into it at eye level is not cut out against them.
  let haze = 1.0 - smoothstep(0.0, 0.025, up);
  let far_in = 1.0 - smoothstep(far_top - edge, far_top, up);
  let far_rim = sky_state.horizon.rgb * 0.25 * (1.0 - smoothstep(0.0, 0.004, far_top - up));
  colour = mix(colour, mix(SHAPE_FAR + far_rim, run_air(dir), haze), far_in);
  let near_in = 1.0 - smoothstep(near_top - edge, near_top, up);
  let near_rim = sky_state.horizon.rgb * 0.2 * (1.0 - smoothstep(0.0, 0.003, near_top - up));
  colour = mix(colour, mix(SHAPE + near_rim, run_air(dir), haze), near_in);
  // Embers rising, near and far, and a little ash falling.
  // Thinning out toward the zenith, where the bearing's cells close to a point.
  let thin = (1.0 - smoothstep(0.55, 0.85, up)) * above;
  let embers = run_specks(bearing, up, 14.0, 0.4, 0.1, 3u) + 0.7 * run_specks(bearing, up, 34.0, 0.4, 0.14, 17u);
  colour += EMBER * embers * 1.8 * thin;
  colour = mix(colour, ASH, 0.6 * thin * run_specks(bearing, up, 22.0, -0.2, 0.06, 29u));
  // Half a level of an 8-bit canvas of dither, so the dark smoke shows no bands.
  let dither = (run_hash(vec2u(in.position.xy)) - 0.5) / 255.0;
  return vec4f(colour + dither, 1.0);
}
`;

/** The Breach run's sky for one device: `drawInto` paints it into a pass of the dungeons' scene, before anything else,
 *  from the eye's `fromEye`, at the scene's seconds `now`. Its pipeline is built off the frame, and until it is ready
 *  nothing is drawn. With reduced motion asked for, it stands where it is. */
export class BreachSky {
  private readonly device: GPUDevice;
  private readonly buffer: GPUBuffer;
  private ready: { readonly pipeline: GPURenderPipeline; readonly group: GPUBindGroup } | null = null;
  private readonly numbers = new Float32Array(20);
  /** The sky's own seconds, which stand still under reduced motion, and the scene's at the last frame. */
  private shown: number | null = null;
  private last = 0;

  constructor(gpu: Gpu) {
    const { device, format } = gpu;
    this.device = device;
    this.buffer = device.createBuffer({
      size: this.numbers.byteLength,
      usage: BUFFER_USAGE.uniform | BUFFER_USAGE.copyDestination,
    });
    const module = device.createShaderModule({ label: 'breach sky', code: BREACH_SKY_WGSL });
    void device
      .createRenderPipelineAsync({
        label: 'breach sky',
        layout: 'auto',
        vertex: { module, entryPoint: 'breach_sky_vertex' },
        fragment: { module, entryPoint: 'breach_sky_fragment', targets: [{ format }] },
        primitive: { topology: 'triangle-list' },
        // Behind all: it tests and writes no depth, and what is drawn after lies over it.
        depthStencil: { format: REVERSED_DEPTH.format, depthWriteEnabled: false, depthCompare: 'always' },
        multisample: { count: SAMPLES },
      })
      .then((pipeline) => {
        const group = device.createBindGroup({
          layout: pipeline.getBindGroupLayout(0),
          entries: [{ binding: 0, resource: { buffer: this.buffer } }],
        });
        this.ready = { pipeline, group };
      })
      // A pipeline that fails (a device lost) leaves the run under the plain dark, as before the sky.
      .catch(() => undefined);
  }

  drawInto(pass: GPURenderPassEncoder, fromEye: Float32Array, now: number): void {
    const toEye = inverted(fromEye);
    const ready = this.ready;
    if (!toEye || !ready) return;
    const seconds = (this.shown = this.shown === null ? now : this.shown + (motionReduced() ? 0 : now - this.last));
    this.last = now;
    const turned = ((seconds % RUN_TURN_S) + RUN_TURN_S) % RUN_TURN_S;
    this.numbers.set(toEye, 0);
    this.numbers.set(
      [turned, (turned / RUN_TURN_S) * Math.PI * 2, ((seconds % RUN_CHURN_S) + RUN_CHURN_S) % RUN_CHURN_S, 0],
      16,
    );
    this.device.queue.writeBuffer(this.buffer, 0, this.numbers);
    pass.setPipeline(ready.pipeline);
    pass.setBindGroup(0, ready.group);
    skyUniformFor(this.device).bindAuto(pass, ready.pipeline, [1, 2]);
    pass.draw(3);
  }
}
