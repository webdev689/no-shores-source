---
type: rule
---
# Agree to the Bit

The game's rules give the same result, to the bit, wherever they run. They are written once, in Rust, and the same
code runs on the server and in the browser
([[Claude's Calls May Sit in Their Decision, and the Rules Are Written Once in Rust]]): the server runs it as the
authority ([[Server-Authoritative Multiplayer]]), and a client that predicts runs it compiled to WebAssembly. The
TypeScript client never decides an outcome. Inside it, maths goes through operations IEEE-754 rounds exactly (+ - * /
and square root) or through a pure-Rust maths library compiled into the rules, never through the platform's `sin`, `exp`
or `powf`. No clocks, no unseeded randomness and no iteration over unordered maps in a result.

**Why.** An MMO's server checks what clients do, and a ship riding a wave must stand at the same height everywhere.
DFO Online had to hand-write its own arctangent and ban `Math.sin` to make browsers agree. Here it holds by
construction: one copy of the rules, compiled for each target.

**Checked by.** Clippy's list of disallowed methods, across the workspace, for the platform's maths and clocks; review,
for randomness and unordered maps; and the fingerprint tests of the [[Land]] and of [[Movement]], which run the same
land and the same moves natively and as WebAssembly and compare the bits.
