import type { Caption } from "@remotion/captions";

/** A spoken word, timed in seconds relative to the start of its block. */
export type Word = { text: string; startSec: number; endSec: number };

/** Lower-case letters/digits only, so "Alarm," matches "alarm". */
export const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");

/** Words of one block, with times relative to the block's start. */
export const wordsForBlock = (
  captions: Caption[],
  blockStartMs: number,
  blockEndMs: number,
): Word[] =>
  captions
    .filter((c) => c.startMs >= blockStartMs - 5 && c.startMs <= blockEndMs + 5)
    .map((c) => ({
      text: c.text,
      startSec: (c.startMs - blockStartMs) / 1000,
      endSec: (c.endMs - blockStartMs) / 1000,
    }));

/**
 * Cue finder. `cue("alarm", 0.3)` = second at which the word "alarm" starts being spoken in this
 * block; if the word is not found it falls back to 30% of the block, so a scene never breaks if
 * the script text changes. `nth` picks the n-th occurrence.
 */
export const makeCue =
  (words: Word[], durSec: number) =>
  (key: string, fallbackFrac = 0.5, nth = 0): number => {
    const k = norm(key);
    let seen = 0;
    for (const w of words) {
      if (norm(w.text).startsWith(k)) {
        if (seen === nth) return w.startSec;
        seen++;
      }
    }
    return durSec * fallbackFrac;
  };

export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const smooth = (x: number) => {
  const c = clamp01(x);
  return c * c * (3 - 2 * c);
};

/** 0 before `a`, eases to 1 at `b`. */
export const ramp = (sec: number, a: number, b: number) => smooth((sec - a) / Math.max(0.001, b - a));

/** Rises quickly at `at`, falls back to 0 over `down` seconds. */
export const pulse = (sec: number, at: number, up = 0.08, down = 0.5) => {
  if (sec < at) return 0;
  const x = sec - at;
  return x < up ? x / up : Math.max(0, 1 - (x - up) / down);
};

/** Window envelope: 1 between a and b with soft edges. */
export const window01 = (sec: number, a: number, b: number, edge = 0.18) =>
  Math.min(ramp(sec, a, a + edge), 1 - ramp(sec, b - edge, b));

/** Decaying jolt (flinch / jump) starting at `at`; returns metres. */
export const jolt = (sec: number, at: number, amp = 0.07) => {
  if (sec < at) return 0;
  const x = sec - at;
  return amp * Math.exp(-x * 5) * Math.abs(Math.sin(x * 16));
};

/** Stable pseudo-random phase per character id, so nobody moves in lockstep. */
export const seedOf = (id: string) => {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) % 997;
  return h / 100;
};

export type V3 = [number, number, number];

/**
 * Head yaw (radians) a character at `from`, whose body faces `rotY`, needs in order to look at `to`.
 * Positive yaw turns toward the character's local +x.
 */
export const yawTo = (from: V3, rotY: number, to: V3, max = 1.1): number => {
  const dx = to[0] - from[0];
  const dz = to[2] - from[2];
  const xl = dx * Math.cos(rotY) - dz * Math.sin(rotY);
  const zl = dx * Math.sin(rotY) + dz * Math.cos(rotY);
  return Math.max(-max, Math.min(max, Math.atan2(xl, zl)));
};

export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const lerp3 = (a: V3, b: V3, t: number): V3 => [
  lerp(a[0], b[0], t),
  lerp(a[1], b[1], t),
  lerp(a[2], b[2], t),
];
