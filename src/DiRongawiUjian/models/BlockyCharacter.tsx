import React, { useMemo } from "react";
import * as THREE from "three";
import { getFormulaMaterial, MATS } from "../materials/proceduralMaterials";

export type CharacterId =
  | "rusdi"
  | "fuad"
  | "ambatu"
  | "narrator"
  | "teacher"
  | "paksuki"
  | "student_a"
  | "student_b"
  | "extra_g1"
  | "extra_b1"
  | "extra_g2";

export type CharacterExpression =
  | "neutral"
  | "smug"
  | "panicked"
  | "shocked"
  | "smiling"
  | "suspicious"
  | "sad";

export type CharacterPose =
  | "standing"
  | "sitting"
  | "holding_phone"
  | "pillow_cover"
  | "dribbling"
  | "writing_arm"
  | "peeking";

/**
 * Continuous procedural motion layered on top of the static pose.
 * Everything is a pure function of `t` (seconds), so it is deterministic per frame.
 */
export type CharacterAnim = {
  /** Global time in seconds (frame / fps). Drives idle breathing, blinking, walking, talking. */
  t?: number;
  /** Per-character phase offset so characters never move in lockstep. */
  seed?: number;
  /** Idle breathing + gentle head drift (default true). */
  idle?: boolean;
  /** Walk-cycle intensity 0..1 (legs and arms swing; only for standing poses). */
  walk?: number;
  walkSpeed?: number;
  /** Mouth movement intensity 0..1 (speaking). */
  talk?: number;
  /** Vertical offset in metres (jumps, flinches). */
  bob?: number;
  /** Upper-body pitch in radians (+ = forward). */
  lean?: number;
  headRoll?: number;
  /** Tremble 0..1 (panic, cold, laughter). */
  shake?: number;
  /** Hand activity 0..1: tapping a phone, or writing when sitting. */
  type?: number;
  /** Extra arm rotation added to the pose (radians). */
  armL?: [number, number, number];
  armR?: [number, number, number];
  blink?: boolean;
  /** Idle gesture amount 0..1 (looking around, scratching head, leaning). Default 1. */
  gesture?: number;
};

export type BlockyCharacterProps = {
  character: CharacterId;
  position?: [number, number, number];
  rotationY?: number;
  pose?: CharacterPose;
  expression?: CharacterExpression;
  headYaw?: number;
  headPitch?: number;
  dribblePhase?: number;
  anim?: CharacterAnim;
  /** Optional phone/pillow/crossword held in hands */
  showPhone?: boolean;
  phoneMaterial?: THREE.MeshStandardMaterial;
  showPillow?: boolean;
  showCrossword?: boolean;
  crosswordMaterial?: THREE.MeshStandardMaterial;
  showArmFormula?: boolean;
  showThighFormula?: boolean;
  showBackFormula?: boolean;
  /** Folded cheat note: 0 = hidden, 0..1 = travelling from the desk down into the sock, 1 = tucked in. */
  sockPaper?: number;
  scale?: number;
};

type CharacterConfig = {
  skin: string;
  hair: string;
  shirt: string;
  pants: string;
  tie?: string;
  hairStyle:
    | "spiky"
    | "parted"
    | "quiff"
    | "bun"
    | "peci"
    | "long"
    | "ponytail"
    | "bob"
    | "hijab"
    | "buzz"
    | "curly";
  /** Navy school skirt colour (female students). White socks are drawn instead of trousers. */
  skirt?: string;
  hijabColor?: string;
  eyeStyle?: "dot" | "wide" | "narrow" | "round";
  brow?: "none" | "thin" | "thick";
  lashes?: boolean;
  blush?: boolean;
  nose?: boolean;
  glasses?: boolean;
  batikPattern?: boolean;
  heightScale: number;
};

const CHARACTER_CONFIGS: Record<CharacterId, CharacterConfig> = {
  rusdi: {
    skin: "#c98b5b",
    hair: "#272320",
    shirt: "#ece8df",
    pants: "#1f2a44",
    tie: "#b82525",
    hairStyle: "spiky",
    eyeStyle: "narrow",
    brow: "thick",
    nose: true,
    heightScale: 0.96,
  },
  fuad: {
    skin: "#d49a6a",
    hair: "#1d1b19",
    shirt: "#ece8df",
    pants: "#1f2a44",
    tie: "#b82525",
    hairStyle: "curly",
    eyeStyle: "round",
    brow: "thin",
    glasses: true,
    heightScale: 0.98,
  },
  ambatu: {
    skin: "#9f643e",
    hair: "#161413",
    shirt: "#ece8df",
    pants: "#1d2538",
    tie: "#8f1d1d",
    hairStyle: "quiff",
    eyeStyle: "narrow",
    brow: "thick",
    nose: true,
    heightScale: 1.05,
  },
  narrator: {
    skin: "#cb9062",
    hair: "#24201c",
    shirt: "#ece8df",
    pants: "#1f2a44",
    tie: "#b82525",
    hairStyle: "parted",
    eyeStyle: "dot",
    brow: "thin",
    nose: true,
    heightScale: 0.97,
  },
  teacher: {
    skin: "#d79e72",
    hair: "#2e2722",
    shirt: "#7c532f",
    pants: "#2b2c33",
    hairStyle: "bun",
    glasses: true,
    batikPattern: true,
    heightScale: 1.07,
  },
  paksuki: {
    skin: "#a87049",
    hair: "#4c4a46",
    shirt: "#797e59",
    pants: "#2b2b28",
    hairStyle: "peci",
    glasses: true,
    heightScale: 1.05,
  },
  // Sari: hijab, big eyes
  student_a: {
    skin: "#d9a67c",
    hair: "#2b2320",
    shirt: "#ece8df",
    pants: "#1f2a44",
    skirt: "#1f2a44",
    tie: "#b82525",
    hairStyle: "hijab",
    hijabColor: "#f3efe4",
    eyeStyle: "wide",
    brow: "thin",
    lashes: true,
    blush: true,
    heightScale: 0.92,
  },
  // Dewi: ponytail, round eyes
  student_b: {
    skin: "#c98f63",
    hair: "#1d1917",
    shirt: "#ece8df",
    pants: "#1f2a44",
    skirt: "#1f2a44",
    tie: "#b82525",
    hairStyle: "ponytail",
    eyeStyle: "round",
    brow: "thin",
    lashes: true,
    blush: true,
    heightScale: 0.93,
  },
  extra_g1: {
    skin: "#e0b48a",
    hair: "#3a2a20",
    shirt: "#ece8df",
    pants: "#1f2a44",
    skirt: "#1f2a44",
    tie: "#b82525",
    hairStyle: "bob",
    eyeStyle: "wide",
    brow: "none",
    lashes: true,
    blush: true,
    heightScale: 0.92,
  },
  extra_b1: {
    skin: "#a9714a",
    hair: "#151312",
    shirt: "#ece8df",
    pants: "#1f2a44",
    tie: "#b82525",
    hairStyle: "buzz",
    eyeStyle: "dot",
    brow: "thick",
    nose: true,
    heightScale: 1.0,
  },
  extra_g2: {
    skin: "#d2a077",
    hair: "#241d1a",
    shirt: "#ece8df",
    pants: "#1f2a44",
    skirt: "#1f2a44",
    tie: "#b82525",
    hairStyle: "hijab",
    hijabColor: "#e8f0ee",
    eyeStyle: "narrow",
    brow: "thin",
    lashes: true,
    heightScale: 0.93,
  },
};

export const BlockyCharacter: React.FC<BlockyCharacterProps> = ({
  character,
  position = [0, 0, 0],
  rotationY = 0,
  pose = "standing",
  expression = "neutral",
  headYaw = 0,
  headPitch = 0,
  dribblePhase = 0,
  anim,
  showPhone = false,
  phoneMaterial,
  showPillow = false,
  showCrossword = false,
  crosswordMaterial,
  showArmFormula = false,
  showThighFormula = false,
  showBackFormula = false,
  sockPaper = 0,
  scale = 1,
}) => {
  const cfg = CHARACTER_CONFIGS[character];

  const mats = useMemo(() => {
    return {
      skin: MATS.skin(cfg.skin, character),
      hair: MATS.hair(cfg.hair, character),
      shirt: MATS.fabric(cfg.shirt, `shirt_${character}`),
      pants: MATS.fabric(cfg.pants, `pants_${character}`, 0.2),
      tie: cfg.tie ? MATS.fabric(cfg.tie, `tie_${character}`, 0.1) : null,
      shoe: MATS.fabric("#202124", "shoe", 0.28),
      sole: MATS.paper(),
      eye: MATS.hair("#171515", "eye"),
      gold: MATS.fabric("#d2ae57", "batik_gold", 0.12),
      peci: MATS.fabric("#1c1b1d", "peci", 0.2),
      glasses: MATS.paintedMetal("#1e1e22", "glasses"),
      hijab: MATS.fabric(cfg.hijabColor ?? "#f1ece0", `hijab_${character}`, 0.22),
      skirt: MATS.fabric(cfg.skirt ?? "#1f2a44", `skirt_${character}`, 0.2),
      sock: MATS.fabric("#efece6", "sock", 0.2),
      blush: MATS.fabric("#d98782", "blush", 0.5),
      formula: getFormulaMaterial(),
      paper: MATS.fabric("#f7f7f2", "paper_fold", 0.6),
      sclera: MATS.fabric("#f4f1ea", "sclera", 0.3),
      pillow: MATS.fabric("#e6dfd3", "pillow", 0.22),
      ink: MATS.hair("#1f3a8a", "ink"),
      basketball: MATS.basketball(),
    };
  }, [cfg, character]);

  const isSitting = pose === "sitting" || pose === "holding_phone" || pose === "pillow_cover" || pose === "writing_arm";
  const bodyLift = isSitting ? -0.17 : 0;

  // Arm rotations based on pose
  let leftArmRot: [number, number, number] = [0.06, 0, 0.08];
  let rightArmRot: [number, number, number] = [0.06, 0, -0.08];
  if (pose === "holding_phone") {
    leftArmRot = [-1.6, 0.25, 0.18];
    rightArmRot = [-1.6, -0.25, -0.18];
  } else if (pose === "pillow_cover") {
    leftArmRot = [-1.15, 0.35, 0.15];
    rightArmRot = [-1.15, -0.35, -0.15];
  } else if (pose === "writing_arm") {
    leftArmRot = [-0.85, 0.35, 0.15];
    rightArmRot = [-0.95, -0.42, -0.22];
  } else if (pose === "dribbling") {
    leftArmRot = [0.12, 0, 0.12];
    rightArmRot = [-0.55 - Math.abs(Math.sin(dribblePhase)) * 0.35, 0, -0.14];
  } else if (pose === "peeking") {
    leftArmRot = [-0.45, 0.2, 0.15];
    rightArmRot = [-0.65, -0.2, -0.15];
  }

  // Facial expressions
  const eyeScaleY =
    expression === "shocked" || expression === "panicked"
      ? 1.35
      : expression === "smug" || expression === "suspicious"
        ? 0.65
        : 1.0;

  // ---- Procedural motion layer ------------------------------------------------
  const A = anim ?? {};
  const TAU = Math.PI * 2;
  const T = A.t ?? 0;
  const S = A.seed ?? 0;
  const idle = A.idle ?? true;
  const walk = A.walk ?? 0;
  const talk = A.talk ?? 0;
  const shake = A.shake ?? 0;
  const typeAmt = A.type ?? 0;
  const mix = (a: number, b: number, k: number) => a + (b - a) * k;
  const sm = (x: number) => {
    const c = Math.max(0, Math.min(1, x));
    return c * c * (3 - 2 * c);
  };
  // smooth, non-repeating wobble (sum of slow incommensurate sines), -1..1
  const wob = (f: number, ph: number) =>
    (Math.sin(TAU * f * T + ph + S) + 0.6 * Math.sin(TAU * f * 1.73 * T + ph * 2.1 + S * 1.3)) / 1.6;

  const breath = idle ? Math.sin(TAU * 0.27 * T + S * 3.1) : 0;
  const swing = Math.sin(TAU * (A.walkSpeed ?? 1.8) * T) * 0.62 * walk;
  const walkBob = Math.abs(swing) * 0.05;
  const shakeX = shake * 0.012 * Math.sin(T * 61 + S * 5);
  const shakeZ = shake * 0.008 * Math.cos(T * 53 + S * 3);

  // Idle gesture scheduler: every few seconds each character does something different.
  const gAmt = (A.gesture ?? 1) * (idle ? 1 : 0);
  const slotLen = 4.6 + (Math.floor(S * 10) % 5) * 0.8;
  const gt = T + S * 2.1;
  const slot = Math.floor(gt / slotLen);
  const gp = (gt % slotLen) / slotLen;
  const hh = Math.sin(slot * 127.1 + S * 311.7) * 43758.5453;
  const g = Math.floor((hh - Math.floor(hh)) * 7);
  const gEnv = Math.sin(Math.PI * sm((gp - 0.12) / 0.55));
  const side = (slot + Math.floor(S * 3)) % 2 === 0 ? 1 : -1;
  const gLook = g === 1 ? gEnv * 0.6 * side * gAmt : g === 5 ? gEnv * 0.35 * -side * gAmt : 0;
  const gScratch = g === 2 && pose === "sitting" ? gEnv * gAmt : 0;
  const gLeanBack = g === 3 ? gEnv * 0.1 * gAmt : 0;
  const gDown = g === 4 ? gEnv * 0.22 * gAmt : g === 6 ? gEnv * -0.12 * gAmt : 0;
  const gTilt = g === 5 || g === 1 ? gEnv * 0.1 * side * gAmt : 0;

  const dYaw =
    (idle ? 0.1 * wob(0.09, 1) : 0) + gLook + shake * 0.05 * Math.sin(T * 47 + S);
  const dPitch =
    (idle ? 0.03 * wob(0.13, 2) : 0) + gDown + talk * 0.035 * Math.sin(TAU * 2.1 * T);
  const headRollFinal = (A.headRoll ?? 0) + gTilt + (idle ? 0.025 * wob(0.07, 3) : 0);
  const leanFinal = (A.lean ?? 0) - gLeanBack + (idle ? 0.012 * breath : 0);

  const shakeAmt = shake;
  void shakeAmt;
  const blinkPhase = (T + S * 1.37) % 3.4;
  const blinkMul = (A.blink ?? true) && blinkPhase < 0.12 ? 0.12 : 1;
  const eyeY = eyeScaleY * blinkMul;
  const eyeDims: [number, number, number] =
    cfg.eyeStyle === "wide"
      ? [0.05, 0.062, 0.016]
      : cfg.eyeStyle === "narrow"
        ? [0.07, 0.03, 0.015]
        : cfg.eyeStyle === "round"
          ? [0.056, 0.056, 0.015]
          : [0.048, 0.052, 0.015];
  const legMat = cfg.skirt ? mats.sock : mats.pants;
  const mouthScale = 1 + talk * (0.3 + 2.4 * Math.abs(Math.sin(TAU * 3.4 * T + S)));

  // Seated students rest their forearms ON the desk (never through it). Shoulders sit ~0.95 m high
  // and the desk top is 0.76 m, so the arm must point almost horizontally (a ~ 1.3 rad from down).
  const rest = pose === "sitting" ? 1 : 0;
  // writing: slow strokes with pauses, not a constant tremble
  const strokeEnv = sm(Math.sin(TAU * 0.21 * T + S * 2) * 2 + 0.6);
  const wr = wob(0.55, 4) * typeAmt * strokeEnv;
  const wr2 = wob(0.8, 5) * typeAmt * strokeEnv;
  // phone tapping: short bursts of quick thumb taps with pauses between
  const burst = sm(Math.sin(TAU * 0.5 * T + S * 1.7) * 3 + 0.4);
  const tap = Math.max(0, Math.sin(TAU * 4.2 * T + S)) * burst * typeAmt;

  const restBreath = rest * 0.02 * breath;
  const armLFinal: [number, number, number] = [
    mix(leftArmRot[0], -1.3, rest) - swing * 0.9 + (A.armL?.[0] ?? 0) +
      (pose === "holding_phone" ? tap * 0.05 : 0) + restBreath,
    mix(leftArmRot[1], 0.2, rest) + (A.armL?.[1] ?? 0),
    mix(leftArmRot[2], 0.1, rest) + (A.armL?.[2] ?? 0),
  ];
  const armRFinal: [number, number, number] = [
    mix(rightArmRot[0], -1.36, rest) + swing * 0.9 + (A.armR?.[0] ?? 0) +
      (pose === "holding_phone" ? -tap * 0.05 : 0) +
      (rest > 0 || pose === "writing_arm" ? wr * 0.05 : 0) - gScratch * 1.45 + restBreath,
    mix(rightArmRot[1], -0.22, rest) + (A.armR?.[1] ?? 0) + (rest > 0 ? wr2 * 0.1 : 0) - gScratch * 0.2,
    mix(rightArmRot[2], -0.1, rest) + (A.armR?.[2] ?? 0) + (rest > 0 ? wr2 * 0.07 : 0) - gScratch * 0.3,
  ];
  const legSwing = (i: number) => (i === 0 ? swing : -swing);

  return (
    <group
      position={[position[0] + shakeX, position[1], position[2] + shakeZ]}
      rotation={[0, rotationY, 0]}
      scale={scale * cfg.heightScale}
    >
      <group position={[0, bodyLift + (A.bob ?? 0) + walkBob, 0]}>
        {/* SKIRT (female students) */}
        {cfg.skirt && (
          <group>
            <mesh position={[0, 0.47, 0]} material={mats.skirt} castShadow receiveShadow>
              <boxGeometry args={[0.54, 0.3, 0.42]} />
            </mesh>
            {isSitting && (
              <mesh position={[0, 0.58, 0.2]} material={mats.skirt} castShadow receiveShadow>
                <boxGeometry args={[0.52, 0.1, 0.46]} />
              </mesh>
            )}
          </group>
        )}

        {/* LEGS */}
        {[-0.14, 0.14].map((xOff, i) => (
          <group
            key={i}
            position={[xOff, 0.56, 0]}
            rotation={isSitting ? [-Math.PI / 2.05, 0, 0] : [legSwing(i), 0, 0]}
          >
            {showThighFormula && i === 1 && (
              <>
                <mesh position={[0, -0.17, 0.1385]} material={mats.formula}>
                  <planeGeometry args={[0.2, 0.26]} />
                </mesh>
                <mesh position={[0.1005, -0.17, 0]} rotation={[0, Math.PI / 2, 0]} material={mats.formula}>
                  <planeGeometry args={[0.28, 0.22]} />
                </mesh>
              </>
            )}
            {/* Thigh */}
            <mesh position={[0, -0.17, 0]} material={legMat} castShadow receiveShadow>
              <boxGeometry args={[0.25, 0.34, 0.27]} />
            </mesh>
            {/* Knee: the shin hangs straight down when seated and bends back while walking */}
            <group
              position={[0, -0.34, 0]}
              rotation={isSitting ? [Math.PI / 2.05, 0, 0] : [Math.max(0, legSwing(i)) * 0.8, 0, 0]}
            >
              <mesh position={[0, -0.045, 0]} material={legMat} castShadow receiveShadow>
                <boxGeometry args={[0.23, 0.09, 0.25]} />
              </mesh>
              <mesh position={[0, -0.135, 0]} material={mats.sock} castShadow receiveShadow>
                <boxGeometry args={[0.235, 0.09, 0.255]} />
              </mesh>
              <mesh position={[0, -0.18, 0.03]} material={mats.shoe} castShadow receiveShadow>
                <boxGeometry args={[0.24, 0.08, 0.31]} />
              </mesh>
            </group>
          </group>
        ))}

        {/* Folded cheat note: slides from the desk down into the sock */}
        {sockPaper > 0 &&
          (() => {
            const k = Math.min(1, sockPaper);
            const lerpN = (a: number, b: number, u: number) => a + (b - a) * u;
            const p0 = [0.1, 0.95, 0.55];
            const p1 = [-0.06, 0.7, 0.56];
            const p2 = [-0.14, 0.43, 0.485];
            const u = k < 0.5 ? sm(k * 2) : sm((k - 0.5) * 2);
            const from = k < 0.5 ? p0 : p1;
            const to = k < 0.5 ? p1 : p2;
            return (
              <mesh
                position={[lerpN(from[0], to[0], u), lerpN(from[1], to[1], u), lerpN(from[2], to[2], u)]}
                rotation={[-0.5 * k, 0, 0.1 * (1 - k)]}
                material={mats.paper}
                castShadow
              >
                <boxGeometry args={[0.08, 0.1, 0.03]} />
              </mesh>
            );
          })()}

        {/* UPPER BODY (lean pivot at hips) */}
        <group position={[0, 0.7, 0]} rotation={[leanFinal, 0, 0]}>
        <group position={[0, -0.7, 0]}>
        {/* TORSO */}
        <group position={[0, 0.85 + breath * 0.004, 0]} scale={[1, 1 + breath * 0.012, 1]}>
          <mesh material={mats.shirt} castShadow receiveShadow>
            <boxGeometry args={[0.56, 0.58, 0.3]} />
          </mesh>

          {showBackFormula && (
            <mesh position={[0, 0.06, -0.153]} rotation={[0, Math.PI, 0]} material={mats.formula}>
              <planeGeometry args={[0.5, 0.5]} />
            </mesh>
          )}

          {/* School red tie & pocket */}
          {mats.tie && (
            <>
              <mesh position={[0, 0.04, 0.155]} material={mats.tie} castShadow>
                <boxGeometry args={[0.09, 0.36, 0.02]} />
              </mesh>
              <mesh position={[0.16, 0.09, 0.153]} material={mats.sole}>
                <boxGeometry args={[0.11, 0.11, 0.01]} />
              </mesh>
            </>
          )}

          {/* Teacher batik square detail matching reference */}
          {cfg.batikPattern && (
            <group position={[0, 0, 0.155]}>
              {[-0.14, 0, 0.14].map((bx, xi) =>
                [-0.12, 0.02, 0.16].map((by, yi) => (
                  <mesh key={`${xi}-${yi}`} position={[bx, by, 0]} material={mats.gold}>
                    <boxGeometry args={[0.06, 0.06, 0.01]} />
                  </mesh>
                )),
              )}
            </group>
          )}

          {/* LEFT ARM */}
          <group position={[-0.4, 0.22, 0]} rotation={armLFinal}>
            <mesh position={[0, -0.1, 0]} material={mats.shirt} castShadow receiveShadow>
              <boxGeometry args={[0.21, 0.22, 0.23]} />
            </mesh>
            <mesh position={[0, -0.34, 0]} material={mats.skin} castShadow receiveShadow>
              <boxGeometry args={[0.19, 0.28, 0.21]} />
            </mesh>
            {showArmFormula && (
              <mesh position={[0, -0.34, 0.112]} material={mats.formula}>
                <planeGeometry args={[0.17, 0.24]} />
              </mesh>
            )}
          </group>

          {/* RIGHT ARM */}
          <group position={[0.4, 0.22, 0]} rotation={armRFinal}>
            <mesh position={[0, -0.1, 0]} material={mats.shirt} castShadow receiveShadow>
              <boxGeometry args={[0.21, 0.22, 0.23]} />
            </mesh>
            <mesh position={[0, -0.34, 0]} material={mats.skin} castShadow receiveShadow>
              <boxGeometry args={[0.19, 0.28, 0.21]} />
            </mesh>
          </group>

          {/* HELD PROPS */}
          {showPhone && phoneMaterial && (
            <group position={[0, 0.27, 0.46]} rotation={[-0.35, 0, 0]}>
              <mesh material={mats.shoe} castShadow>
                <boxGeometry args={[0.13, 0.24, 0.02]} />
              </mesh>
              <mesh position={[0, 0, 0.012]} material={phoneMaterial}>
                <planeGeometry args={[0.11, 0.21]} />
              </mesh>
            </group>
          )}

          {showPillow && (
            <group position={[0, -0.02, 0.44]} rotation={[0.15, 0, 0.1]}>
              <mesh material={mats.pillow} castShadow receiveShadow>
                <boxGeometry args={[0.46, 0.34, 0.18]} />
              </mesh>
            </group>
          )}

          {showCrossword && crosswordMaterial && (
            <group position={[0, -0.04, 0.38]} rotation={[-0.75, 0, 0]}>
              <mesh material={crosswordMaterial} castShadow>
                <boxGeometry args={[0.36, 0.28, 0.01]} />
              </mesh>
            </group>
          )}

          {pose === "dribbling" && (
            <mesh
              position={[0.42, -0.64 + Math.abs(Math.sin(dribblePhase)) * 0.34, 0.28]}
              material={mats.basketball}
              castShadow
              receiveShadow
            >
              <sphereGeometry args={[0.14, 18, 18]} />
            </mesh>
          )}
        </group>

        {/* HEAD */}
        <group position={[0, 1.38 + breath * 0.006, 0]} rotation={[headPitch + dPitch, headYaw + dYaw, headRollFinal]}>
          {/* Neck */}
          <mesh position={[0, -0.2, 0]} material={mats.skin}>
            <boxGeometry args={[0.18, 0.1, 0.18]} />
          </mesh>
          {/* Roblox-style boxy head with rounded cap rim */}
          <mesh material={mats.skin} castShadow receiveShadow>
            <boxGeometry args={[0.46, 0.42, 0.44]} />
          </mesh>
          <mesh position={[0, 0.21, 0]} material={mats.skin} castShadow>
            <boxGeometry args={[0.4, 0.05, 0.38]} />
          </mesh>

          {/* FACE FEATURES */}
          <group position={[0, 0, 0.225]}>
            {/* Eyes */}
            {[-1, 1].map((sx) => (
              <group key={`eye-${sx}`} position={[sx * 0.1, 0.03, 0]}>
                {cfg.eyeStyle === "wide" && (
                  <mesh position={[0, 0, -0.004]} scale={[1, eyeY, 1]} material={mats.sclera}>
                    <boxGeometry args={[0.078, 0.086, 0.012]} />
                  </mesh>
                )}
                <mesh position={[0, 0, 0.002]} scale={[1, eyeY, 1]} material={mats.eye}>
                  <boxGeometry args={eyeDims} />
                </mesh>
                {cfg.lashes && (
                  <mesh position={[sx * 0.03, 0.045, 0.004]} rotation={[0, 0, -sx * 0.5]} material={mats.eye}>
                    <boxGeometry args={[0.035, 0.012, 0.012]} />
                  </mesh>
                )}
              </group>
            ))}

            {/* Eyebrows */}
            {(expression === "smug" || expression === "suspicious") && (
              <>
                <mesh position={[-0.1, 0.09, 0.004]} rotation={[0, 0, -0.2]} material={mats.eye}>
                  <boxGeometry args={[0.08, 0.018, 0.01]} />
                </mesh>
                <mesh position={[0.1, 0.1, 0.004]} rotation={[0, 0, 0.15]} material={mats.eye}>
                  <boxGeometry args={[0.08, 0.018, 0.01]} />
                </mesh>
              </>
            )}
            {(expression === "panicked" || expression === "sad") && (
              <>
                <mesh position={[-0.1, 0.095, 0.004]} rotation={[0, 0, 0.28]} material={mats.eye}>
                  <boxGeometry args={[0.08, 0.018, 0.01]} />
                </mesh>
                <mesh position={[0.1, 0.095, 0.004]} rotation={[0, 0, -0.28]} material={mats.eye}>
                  <boxGeometry args={[0.08, 0.018, 0.01]} />
                </mesh>
              </>
            )}

            {cfg.brow &&
              cfg.brow !== "none" &&
              !["smug", "suspicious", "panicked", "sad"].includes(expression) &&
              [-1, 1].map((sx) => (
                <mesh key={`brow-${sx}`} position={[sx * 0.1, 0.095, 0.004]} material={mats.eye}>
                  <boxGeometry args={[cfg.brow === "thick" ? 0.085 : 0.07, cfg.brow === "thick" ? 0.026 : 0.012, 0.01]} />
                </mesh>
              ))}
            {cfg.blush &&
              [-1, 1].map((sx) => (
                <mesh key={`blush-${sx}`} position={[sx * 0.15, -0.035, 0]} material={mats.blush}>
                  <boxGeometry args={[0.06, 0.035, 0.01]} />
                </mesh>
              ))}
            {cfg.nose && (
              <mesh position={[0, -0.03, 0.022]} material={mats.skin} castShadow>
                <boxGeometry args={[0.04, 0.055, 0.04]} />
              </mesh>
            )}

            {/* Mouth */}
            <group position={[0, -0.085, 0]} scale={[1, mouthScale, 1]}>
            <group position={[0, 0.085, 0]}>
            {expression === "shocked" || expression === "panicked" ? (
              <mesh position={[0, -0.09, 0]} material={mats.eye}>
                <boxGeometry args={[0.08, 0.065, 0.015]} />
              </mesh>
            ) : expression === "smiling" ? (
              <mesh position={[0, -0.085, 0]} material={mats.eye}>
                <boxGeometry args={[0.14, 0.025, 0.015]} />
              </mesh>
            ) : expression === "smug" ? (
              <mesh position={[0.02, -0.08, 0]} rotation={[0, 0, 0.18]} material={mats.eye}>
                <boxGeometry args={[0.11, 0.022, 0.015]} />
              </mesh>
            ) : (
              <mesh position={[0, -0.085, 0]} material={mats.eye}>
                <boxGeometry args={[0.1, 0.02, 0.015]} />
              </mesh>
            )}

            </group>
            </group>

            {/* Glasses */}
            {cfg.glasses && (
              <group position={[0, 0.03, 0.018]}>
                <mesh position={[-0.1, 0, 0]} material={mats.glasses}>
                  <boxGeometry args={[0.12, 0.085, 0.012]} />
                </mesh>
                <mesh position={[0.1, 0, 0]} material={mats.glasses}>
                  <boxGeometry args={[0.12, 0.085, 0.012]} />
                </mesh>
                <mesh position={[0, 0.01, 0]} material={mats.glasses}>
                  <boxGeometry args={[0.08, 0.018, 0.012]} />
                </mesh>
              </group>
            )}
          </group>

          {/* HAIR / HEADGEAR */}
          {cfg.hairStyle === "spiky" && (
            <group position={[0, 0.19, -0.02]}>
              <mesh material={mats.hair} castShadow>
                <boxGeometry args={[0.48, 0.14, 0.46]} />
              </mesh>
              <mesh position={[-0.1, 0.08, 0.06]} rotation={[0.2, 0, 0.25]} material={mats.hair} castShadow>
                <boxGeometry args={[0.14, 0.12, 0.16]} />
              </mesh>
              <mesh position={[0.08, 0.1, 0.02]} rotation={[-0.15, 0, -0.22]} material={mats.hair} castShadow>
                <boxGeometry args={[0.16, 0.14, 0.18]} />
              </mesh>
              <mesh position={[0, 0.07, -0.14]} material={mats.hair} castShadow>
                <boxGeometry args={[0.46, 0.28, 0.18]} />
              </mesh>
            </group>
          )}

          {cfg.hairStyle === "parted" && (
            <group position={[0, 0.18, -0.02]}>
              <mesh material={mats.hair} castShadow>
                <boxGeometry args={[0.48, 0.14, 0.46]} />
              </mesh>
              <mesh position={[-0.12, -0.04, 0.18]} rotation={[0, 0, 0.12]} material={mats.hair} castShadow>
                <boxGeometry args={[0.2, 0.08, 0.1]} />
              </mesh>
              <mesh position={[0, 0.02, -0.18]} material={mats.hair} castShadow>
                <boxGeometry args={[0.46, 0.34, 0.12]} />
              </mesh>
            </group>
          )}

          {cfg.hairStyle === "quiff" && (
            <group position={[0, 0.19, -0.01]}>
              <mesh material={mats.hair} castShadow>
                <boxGeometry args={[0.47, 0.12, 0.45]} />
              </mesh>
              <mesh position={[0, 0.11, 0.08]} rotation={[-0.25, 0, 0]} material={mats.hair} castShadow>
                <boxGeometry args={[0.34, 0.16, 0.24]} />
              </mesh>
              <mesh position={[0, -0.03, -0.19]} material={mats.hair} castShadow>
                <boxGeometry args={[0.45, 0.28, 0.1]} />
              </mesh>
            </group>
          )}

          {cfg.hairStyle === "bun" && (
            <group position={[0, 0.19, -0.03]}>
              <mesh material={mats.hair} castShadow>
                <boxGeometry args={[0.48, 0.15, 0.46]} />
              </mesh>
              <mesh position={[0, -0.04, -0.26]} material={mats.hair} castShadow>
                <boxGeometry args={[0.22, 0.22, 0.16]} />
              </mesh>
            </group>
          )}

          {cfg.hairStyle === "long" && (
            <group>
              <mesh position={[0, 0.19, -0.02]} material={mats.hair} castShadow>
                <boxGeometry args={[0.49, 0.14, 0.47]} />
              </mesh>
              <mesh position={[0, 0.115, 0.215]} material={mats.hair} castShadow>
                <boxGeometry args={[0.47, 0.07, 0.06]} />
              </mesh>
              <mesh position={[0, -0.08, -0.215]} material={mats.hair} castShadow>
                <boxGeometry args={[0.5, 0.58, 0.1]} />
              </mesh>
              {[-1, 1].map((sx) => (
                <mesh key={sx} position={[sx * 0.255, -0.02, -0.02]} material={mats.hair} castShadow>
                  <boxGeometry args={[0.07, 0.4, 0.4]} />
                </mesh>
              ))}
            </group>
          )}

          {cfg.hairStyle === "ponytail" && (
            <group>
              <mesh position={[0, 0.19, -0.02]} material={mats.hair} castShadow>
                <boxGeometry args={[0.49, 0.14, 0.47]} />
              </mesh>
              <mesh position={[0, 0.115, 0.215]} material={mats.hair} castShadow>
                <boxGeometry args={[0.47, 0.07, 0.06]} />
              </mesh>
              <mesh position={[0, 0.0, -0.215]} material={mats.hair} castShadow>
                <boxGeometry args={[0.47, 0.34, 0.08]} />
              </mesh>
              <group position={[0, 0.08, -0.29]} rotation={[0.3 + 0.18 * Math.sin(TAU * 0.6 * T + S) + walk * 0.2, 0, 0.1 * Math.sin(TAU * 0.4 * T + S)]}>
                <mesh position={[0, -0.16, 0]} material={mats.hair} castShadow>
                  <boxGeometry args={[0.13, 0.36, 0.12]} />
                </mesh>
                <mesh position={[0, 0.02, 0]} material={mats.tie ?? mats.hair}>
                  <boxGeometry args={[0.15, 0.05, 0.14]} />
                </mesh>
              </group>
            </group>
          )}

          {cfg.hairStyle === "bob" && (
            <group>
              <mesh position={[0, 0.19, -0.02]} material={mats.hair} castShadow>
                <boxGeometry args={[0.49, 0.14, 0.47]} />
              </mesh>
              <mesh position={[0, 0.115, 0.215]} material={mats.hair} castShadow>
                <boxGeometry args={[0.47, 0.07, 0.06]} />
              </mesh>
              <mesh position={[0, 0.02, -0.215]} material={mats.hair} castShadow>
                <boxGeometry args={[0.5, 0.34, 0.1]} />
              </mesh>
              {[-1, 1].map((sx) => (
                <mesh key={sx} position={[sx * 0.255, 0.04, -0.02]} material={mats.hair} castShadow>
                  <boxGeometry args={[0.07, 0.3, 0.4]} />
                </mesh>
              ))}
            </group>
          )}

          {cfg.hairStyle === "hijab" && (
            <group>
              <mesh position={[0, 0.255, -0.01]} material={mats.hijab} castShadow>
                <boxGeometry args={[0.53, 0.1, 0.5]} />
              </mesh>
              {[-1, 1].map((sx) => (
                <mesh key={sx} position={[sx * 0.265, 0.0, -0.01]} material={mats.hijab} castShadow>
                  <boxGeometry args={[0.07, 0.5, 0.5]} />
                </mesh>
              ))}
              <mesh position={[0, -0.02, -0.255]} material={mats.hijab} castShadow>
                <boxGeometry args={[0.53, 0.55, 0.08]} />
              </mesh>
              <mesh position={[0, 0.185, 0.235]} material={mats.hijab} castShadow>
                <boxGeometry args={[0.47, 0.07, 0.05]} />
              </mesh>
              <mesh position={[0, -0.215, 0.235]} material={mats.hijab} castShadow>
                <boxGeometry args={[0.47, 0.07, 0.05]} />
              </mesh>
              <mesh position={[0, -0.33, -0.02]} material={mats.hijab} castShadow>
                <boxGeometry args={[0.62, 0.22, 0.52]} />
              </mesh>
            </group>
          )}

          {cfg.hairStyle === "buzz" && (
            <group>
              <mesh position={[0, 0.225, -0.01]} material={mats.hair} castShadow>
                <boxGeometry args={[0.475, 0.07, 0.47]} />
              </mesh>
              <mesh position={[0, 0.1, -0.235]} material={mats.hair} castShadow>
                <boxGeometry args={[0.475, 0.2, 0.05]} />
              </mesh>
            </group>
          )}

          {cfg.hairStyle === "curly" && (
            <group>
              <mesh position={[0, 0.22, -0.02]} material={mats.hair} castShadow>
                <boxGeometry args={[0.5, 0.1, 0.48]} />
              </mesh>
              {[
                [-0.17, 0.3, 0.1],
                [0.0, 0.33, 0.16],
                [0.17, 0.3, 0.1],
                [-0.18, 0.3, -0.12],
                [0.0, 0.34, -0.1],
                [0.18, 0.3, -0.12],
              ].map(([x, y, z], i) => (
                <mesh key={i} position={[x, y, z]} rotation={[0, i * 0.4, 0]} material={mats.hair} castShadow>
                  <boxGeometry args={[0.15, 0.13, 0.15]} />
                </mesh>
              ))}
              <mesh position={[0, 0.06, -0.235]} material={mats.hair} castShadow>
                <boxGeometry args={[0.49, 0.3, 0.05]} />
              </mesh>
            </group>
          )}

          {cfg.hairStyle === "peci" && (
            <group position={[0, 0.22, 0]}>
              <mesh material={mats.peci} castShadow>
                <boxGeometry args={[0.49, 0.18, 0.48]} />
              </mesh>
            </group>
          )}
        </group>
        </group>
        </group>
      </group>
    </group>
  );
};
