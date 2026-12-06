import React, { useMemo } from "react";
import * as THREE from "three";
import { MATS } from "../materials/proceduralMaterials";

export type CharacterId =
  | "rusdi"
  | "fuad"
  | "ambatu"
  | "narrator"
  | "teacher"
  | "paksuki"
  | "student_a"
  | "student_b";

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
  scale?: number;
};

type CharacterConfig = {
  skin: string;
  hair: string;
  shirt: string;
  pants: string;
  tie?: string;
  hairStyle: "spiky" | "parted" | "quiff" | "bun" | "peci";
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
    heightScale: 0.96,
  },
  fuad: {
    skin: "#d49a6a",
    hair: "#1d1b19",
    shirt: "#ece8df",
    pants: "#1f2a44",
    tie: "#b82525",
    hairStyle: "parted",
    heightScale: 0.98,
  },
  ambatu: {
    skin: "#9f643e",
    hair: "#161413",
    shirt: "#ece8df",
    pants: "#1d2538",
    tie: "#8f1d1d",
    hairStyle: "quiff",
    heightScale: 1.05,
  },
  narrator: {
    skin: "#cb9062",
    hair: "#24201c",
    shirt: "#ece8df",
    pants: "#1f2a44",
    tie: "#b82525",
    hairStyle: "parted",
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
  student_a: {
    skin: "#c48458",
    hair: "#24211f",
    shirt: "#ece8df",
    pants: "#1f2a44",
    tie: "#b82525",
    hairStyle: "parted",
    heightScale: 0.95,
  },
  student_b: {
    skin: "#d69e74",
    hair: "#2d2520",
    shirt: "#ece8df",
    pants: "#1f2a44",
    tie: "#b82525",
    hairStyle: "spiky",
    heightScale: 0.96,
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
      pillow: MATS.fabric("#e6dfd3", "pillow", 0.22),
      ink: MATS.hair("#1f3a8a", "ink"),
      basketball: MATS.basketball(),
    };
  }, [cfg, character]);

  const isSitting = pose === "sitting" || pose === "holding_phone" || pose === "pillow_cover" || pose === "writing_arm";
  const bodyLift = isSitting ? -0.22 : 0;

  // Arm rotations based on pose
  let leftArmRot: [number, number, number] = [0.06, 0, 0.08];
  let rightArmRot: [number, number, number] = [0.06, 0, -0.08];
  if (pose === "holding_phone") {
    leftArmRot = [-0.95, 0.28, 0.2];
    rightArmRot = [-0.95, -0.28, -0.2];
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
  const breath = idle ? Math.sin(TAU * 0.28 * T + S * 3.1) : 0;
  const swing = Math.sin(TAU * (A.walkSpeed ?? 1.8) * T) * 0.62 * walk;
  const walkBob = Math.abs(swing) * 0.05;
  const shakeX = shake * 0.012 * Math.sin(T * 61 + S * 5);
  const shakeZ = shake * 0.008 * Math.cos(T * 53 + S * 3);
  const dYaw =
    (idle ? 0.07 * Math.sin(TAU * 0.11 * T + S * 2.3) : 0) + shake * 0.05 * Math.sin(T * 47 + S);
  const dPitch =
    (idle ? 0.025 * Math.sin(TAU * 0.17 * T + S) : 0) + talk * 0.03 * Math.sin(TAU * 2.1 * T);
  const blinkPhase = (T + S * 1.37) % 3.4;
  const blinkMul = (A.blink ?? true) && blinkPhase < 0.12 ? 0.12 : 1;
  const eyeY = eyeScaleY * blinkMul;
  const mouthScale = 1 + talk * (0.3 + 2.4 * Math.abs(Math.sin(TAU * 3.4 * T + S)));

  // Seated students write when `type` > 0: blend their arms onto the desk.
  const writeBlend = pose === "sitting" ? Math.min(1, typeAmt * 2) : 0;
  const mix = (a: number, b: number, k: number) => a + (b - a) * k;
  const wr = Math.sin(TAU * 2.2 * T + S) * typeAmt;
  const tap = Math.sin(TAU * 5.5 * T + S) * typeAmt;

  const armLFinal: [number, number, number] = [
    mix(leftArmRot[0], -0.75, writeBlend) - swing * 0.9 + (A.armL?.[0] ?? 0) + (pose === "holding_phone" ? tap * 0.035 : 0),
    mix(leftArmRot[1], 0.25, writeBlend) + (A.armL?.[1] ?? 0),
    mix(leftArmRot[2], 0.12, writeBlend) + (A.armL?.[2] ?? 0),
  ];
  const armRFinal: [number, number, number] = [
    mix(rightArmRot[0], -0.9, writeBlend) + swing * 0.9 + (A.armR?.[0] ?? 0) +
      (pose === "holding_phone" ? -tap * 0.035 : 0) + (writeBlend > 0 || pose === "writing_arm" ? wr * 0.06 : 0),
    mix(rightArmRot[1], -0.3, writeBlend) + (A.armR?.[1] ?? 0),
    mix(rightArmRot[2], -0.2, writeBlend) + (A.armR?.[2] ?? 0) +
      (writeBlend > 0 || pose === "writing_arm" ? Math.sin(TAU * 1.1 * T + S) * typeAmt * 0.1 : 0),
  ];
  const legSwing = (i: number) => (i === 0 ? swing : -swing);

  return (
    <group
      position={[position[0] + shakeX, position[1], position[2] + shakeZ]}
      rotation={[0, rotationY, 0]}
      scale={scale * cfg.heightScale}
    >
      <group position={[0, bodyLift + (A.bob ?? 0) + walkBob, 0]}>
        {/* LEGS */}
        {[-0.14, 0.14].map((xOff, i) => (
          <group
            key={i}
            position={[xOff, 0.56, 0]}
            rotation={isSitting ? [-Math.PI / 2.05, 0, 0] : [legSwing(i), 0, 0]}
          >
            {/* Upper trousers / shorts */}
            <mesh position={[0, -0.17, 0]} material={mats.pants} castShadow receiveShadow>
              <boxGeometry args={[0.25, 0.34, 0.27]} />
            </mesh>
            {/* Lower leg / sock + shoe */}
            <mesh position={[0, -0.43, 0]} material={mats.pants} castShadow receiveShadow>
              <boxGeometry args={[0.23, 0.18, 0.25]} />
            </mesh>
            <mesh position={[0, -0.52, 0.03]} material={mats.shoe} castShadow receiveShadow>
              <boxGeometry args={[0.24, 0.08, 0.31]} />
            </mesh>
          </group>
        ))}

        {/* UPPER BODY (lean pivot at hips) */}
        <group position={[0, 0.7, 0]} rotation={[A.lean ?? 0, 0, 0]}>
        <group position={[0, -0.7, 0]}>
        {/* TORSO */}
        <group position={[0, 0.85 + breath * 0.004, 0]} scale={[1, 1 + breath * 0.012, 1]}>
          <mesh material={mats.shirt} castShadow receiveShadow>
            <boxGeometry args={[0.56, 0.58, 0.3]} />
          </mesh>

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
              <mesh position={[0, -0.34, 0.108]} material={mats.ink}>
                <boxGeometry args={[0.12, 0.16, 0.01]} />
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
            <group position={[0, -0.05, 0.42]} rotation={[-0.65, 0, 0]}>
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
        <group position={[0, 1.38 + breath * 0.006, 0]} rotation={[headPitch + dPitch, headYaw + dYaw, A.headRoll ?? 0]}>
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
            <mesh position={[-0.1, 0.03, 0]} scale={[1, eyeY, 1]} material={mats.eye}>
              <boxGeometry args={[0.048, 0.052, 0.015]} />
            </mesh>
            <mesh position={[0.1, 0.03, 0]} scale={[1, eyeY, 1]} material={mats.eye}>
              <boxGeometry args={[0.048, 0.052, 0.015]} />
            </mesh>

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
            <group position={[0, 0.16, -0.03]}>
              <mesh material={mats.hair} castShadow>
                <boxGeometry args={[0.48, 0.15, 0.46]} />
              </mesh>
              <mesh position={[0, -0.04, -0.26]} material={mats.hair} castShadow>
                <boxGeometry args={[0.22, 0.22, 0.16]} />
              </mesh>
            </group>
          )}

          {cfg.hairStyle === "peci" && (
            <group position={[0, 0.21, 0]}>
              <mesh material={mats.peci} castShadow>
                <boxGeometry args={[0.44, 0.18, 0.44]} />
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
