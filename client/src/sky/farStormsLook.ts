import { TOWER_SIGHT_M, TOWERS_MOST } from './farStorms.ts';

/** How high a far storm's anvil stands at its strongest and at the threshold, and its base over the sea, metres. */
export const TOWER_TOP_M = 12_000;
export const TOWER_LOW_TOP_M = 7_500;
export const TOWER_BASE_M = 700;

/**
 * The far storms on the horizon (farStorms.ts), drawn into the sky (SKY_DOME_WGSL's `sky`): each a dark tower of cloud
 * standing on the sea where the storm field runs high, its trunk rising from a low base to an anvil that spreads at its
 * top, its edge billowing and churning with the clouds' drift; under its base the rain hangs in grey shafts slanting to
 * the sea, and the strikes falling under it light it from within. Seen from inside its own radius it fades, as the deck
 * overhead (read at the eye) is the storm there. Nearer towers hide farther ones; distance hazes them into the horizon.
 * It reads the Sky uniform's storm rows and `value_noise`, with SKY_WGSL and WATER_WGSL.
 */
export const FAR_STORMS_WGSL = /* wgsl */ `
const TOWER_TOP_M = ${TOWER_TOP_M.toFixed(1)};
const TOWER_LOW_TOP_M = ${TOWER_LOW_TOP_M.toFixed(1)};
const TOWER_BASE_M = ${TOWER_BASE_M.toFixed(1)};
const TOWER_SIGHT_M = ${TOWER_SIGHT_M.toFixed(1)};

// One tower along a view: its colour and alpha. 'level' is the view's way across the sea (a unit vector east and
// south) and 'rise' how far it climbs a metre out.
fn far_storm(index: u32, level: vec2f, rise: f32) -> vec4f {
  let place = sky_state.storms[index * 2u];
  let more = sky_state.storms[index * 2u + 1u];
  let away = max(length(place.xy), 1.0);
  let toward = place.xy / away;
  let ahead = dot(level, toward);
  let radius = place.z;
  // Inside its radius the deck overhead is the storm; far past sight it is gone into the haze.
  let shown = smoothstep(radius * 0.7, radius * 1.5, away) * (1.0 - smoothstep(TOWER_SIGHT_M, TOWER_SIGHT_M * 1.5, away - radius));
  if (ahead <= 0.05 || shown <= 0.0) { return vec4f(0.0); }
  // Where the view passes the tower's middle: metres to its side and metres up, at its distance.
  let across = (level.x * toward.y - level.y * toward.x) / ahead * away;
  let height = rise / ahead * away;
  let strength = smoothstep(0.5, 1.0, place.w);
  let top = mix(TOWER_LOW_TOP_M, TOWER_TOP_M, strength);
  if (height > top * 1.15 || abs(across) > radius * 2.6) { return vec4f(0.0); }
  let up_share = clamp((height - TOWER_BASE_M) / (top - TOWER_BASE_M), 0.0, 1.0);
  // The billows: two octaves churning slowly with the deck's drift, each tower its own.
  let churn = sky_state.drift.xy * 0.6 + vec2f(more.y * 97.0, more.y * 41.0);
  let billow = (value_noise(vec2f(across, height) / 1800.0 + churn) - 0.5) * 0.5
    + (value_noise(vec2f(across, height) / 700.0 + churn * 1.7 + vec2f(9.0, 4.0)) - 0.5) * 0.25;
  // A trunk narrower than the storm, swelling into the anvil spread wide at its top.
  let anvil = smoothstep(0.65, 0.92, up_share);
  let width = radius * (0.45 + 0.12 * up_share + 1.0 * anvil * strength) * (1.0 + billow);
  let crown = top * (1.0 + 0.08 * billow);
  let edge = 1.0 - smoothstep(width * 0.82, width, abs(across));
  let body = edge * smoothstep(TOWER_BASE_M * 0.85, TOWER_BASE_M * 1.2, height) * (1.0 - smoothstep(crown * 0.93, crown, height));
  // The rain under its base: soft shafts slanting with the wind, densest at its heart, thinning toward the sea.
  var rain = 0.0;
  if (height <= TOWER_BASE_M * 1.2) {
    let slant = across + height * dot(sky_state.wind.xy, vec2f(toward.y, -toward.x)) * 0.04;
    let shafts = value_noise(vec2f(slant / 700.0 + more.y * 13.0, sky_state.drift.x * 2.0)) * 0.6
      + value_noise(vec2f(slant / 210.0 + more.y * 29.0, sky_state.drift.y * 3.0)) * 0.4;
    let veil = 1.0 - smoothstep(radius * 0.25, radius * 0.6, abs(slant));
    let falling = 0.55 + 0.45 * clamp(height / TOWER_BASE_M, 0.0, 1.0);
    rain = veil * (0.35 + 0.45 * shafts) * falling * (0.6 + 0.4 * strength);
  }
  let alpha = max(body, rain) * shown;
  if (alpha <= 0.0) { return vec4f(0.0); }
  // Lit by the key light on its side toward it and from above, dark at its base; its billows each shaded rounded,
  // brighter where they bulge; its top catches the low sun's glow.
  let ambient = mix(sky_state.horizon.rgb, sky_state.zenith.rgb, 0.4);
  let grey = mix(ambient, vec3f(luma(ambient)), 0.7);
  let side = clamp(across / max(width, 1.0), -1.0, 1.0);
  let key_across = dot(normalize(sky_state.key.xy + vec2f(1e-5, 0.0)), vec2f(toward.y, -toward.x));
  let facing = clamp(0.55 + 0.45 * side * key_across - 0.25 * dot(toward, normalize(sky_state.key.xy + vec2f(1e-5, 0.0))), 0.0, 1.0);
  let puff = value_noise(vec2f(across, height) / 950.0 + churn * 1.3 + vec2f(3.0, 8.0));
  let lift = max(sky_state.key.z, 0.0);
  let lit = (0.06 + 0.5 * pow(up_share, 0.8)) * (0.35 + 0.65 * facing) * (0.35 + 0.65 * lift) * (0.75 + 0.5 * puff);
  var colour = grey * (0.28 + 0.38 * up_share) * (0.8 + 0.35 * puff) + sky_state.key_light.rgb * lit;
  colour += twilight_glow() * up_share * up_share * 0.5;
  // The rain's veil is paler than the cloud over it, as falling water is against its base.
  colour = mix(colour, grey * 0.5, (1.0 - smoothstep(TOWER_BASE_M * 0.9, TOWER_BASE_M * 1.1, height)) * 0.8);
  if (more.x > 0.0) {
    let inside = 0.6 + 0.8 * value_noise(vec2f(across, height) / 900.0 + vec2f(more.y * 7.0, sky_state.weather.y));
    colour += vec3f(0.72, 0.78, 1.0) * more.x * (1.4 - up_share) * inside;
  }
  // Far off it hazes into the horizon.
  colour = mix(colour, sky_state.horizon.rgb, (1.0 - exp(-away / 60000.0)) * 0.7);
  return vec4f(colour, alpha);
}

// Every far storm along an upward or level view, nearest first, each hiding what lies behind it.
fn far_storms(direction: vec3f) -> vec4f {
  let count = min(u32(sky_state.storm_count.x), ${TOWERS_MOST}u);
  if (count == 0u || direction.z < -0.02) { return vec4f(0.0); }
  let flat = max(length(direction.xy), 1e-4);
  let level = direction.xy / flat;
  let rise = max(direction.z, 0.0) / flat;
  var out = vec4f(0.0);
  for (var index = 0u; index < count; index++) {
    if (out.a >= 0.99) { break; }
    let tower = far_storm(index, level, rise);
    out = vec4f(out.rgb + tower.rgb * tower.a * (1.0 - out.a), out.a + tower.a * (1.0 - out.a));
  }
  return vec4f(out.rgb / max(out.a, 1e-4), out.a);
}
`;
