---
id: 570

Bringing Blender output into Bevy 0.20:
- Bevy 0.20.1 needs rustc 1.97.1; the repo pinned 1.97.0, found only at the first build. Check a new dependency's
  rust-version before pinning (cargo info / its Cargo.toml).
- Bevy's glTF loader reads emissive strength as nits; Blender's strength 1 is ~1000 nits at Exposure::BLENDER
  (1.2 * 2^9.7), so the export scales it or glows render black.
- Without an EnvironmentMapLight, metal renders near black (Blender reflects its world); hemispherical_gradient
  reproduces a simple sky.
- Turning a stage's layout 180° must not turn the lights that light figures facing the other way: the first
  in-engine run lit the figures' backs. A headless run (Xvfb + mesa lavapipe + xdotool) caught all of this.
