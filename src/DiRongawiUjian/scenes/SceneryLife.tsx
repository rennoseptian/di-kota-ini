import React, { useMemo } from "react";
import { MATS } from "../materials/proceduralMaterials";
import { BlockyCharacter, CharacterId } from "../models/BlockyCharacter";
import { seedOf } from "../choreography/motion";

type V3 = [number, number, number];

/** ---------- Voxel tree that sways in the wind ---------- */
const Tree: React.FC<{ pos: V3; h?: number; s?: number; t: number; seed: number; tone?: 0 | 1 | 2 }> = ({
  pos,
  h = 2.6,
  s = 1,
  t,
  seed,
  tone = 0,
}) => {
  const mats = useMemo(
    () => ({
      trunk: MATS.fabric("#5b3d26", "tree_trunk", 0.95),
      leaf: [
        MATS.fabric("#63b24f", "leaf_a", 0.9),
        MATS.fabric("#78c45c", "leaf_b", 0.9),
        MATS.fabric("#4fa043", "leaf_c", 0.9),
      ],
    }),
    [],
  );
  const sway = 0.022 * Math.sin(t * 0.9 + seed) + 0.01 * Math.sin(t * 2.1 + seed * 2);
  const lm = mats.leaf[tone];
  const lm2 = mats.leaf[(tone + 1) % 3];
  return (
    <group position={pos} scale={s}>
      <mesh position={[0, h / 2, 0]} material={mats.trunk}>
        <boxGeometry args={[0.38, h, 0.38]} />
      </mesh>
      <group position={[0, h, 0]} rotation={[sway * 0.7, seed, sway]}>
        <mesh position={[0, 0.75, 0]} material={lm}>
          <boxGeometry args={[2.3, 1.5, 2.3]} />
        </mesh>
        <mesh position={[0, 1.9, 0]} material={lm2}>
          <boxGeometry args={[1.5, 1.1, 1.5]} />
        </mesh>
        <mesh position={[1.05, 0.5, 0.3]} material={lm2}>
          <boxGeometry args={[1.3, 1.1, 1.4]} />
        </mesh>
        <mesh position={[-1.0, 0.6, -0.4]} material={lm2}>
          <boxGeometry args={[1.3, 1.2, 1.3]} />
        </mesh>
        <mesh position={[0.2, 0.4, 1.0]} material={lm}>
          <boxGeometry args={[1.3, 1.0, 1.2]} />
        </mesh>
      </group>
    </group>
  );
};

const Bush: React.FC<{ pos: V3; s?: number; t: number; seed: number }> = ({ pos, s = 1, t, seed }) => {
  const m = useMemo(() => MATS.fabric("#58a847", "bush", 0.92), []);
  return (
    <mesh
      position={[pos[0], pos[1] + 0.35 * s, pos[2]]}
      rotation={[0, seed, 0.02 * Math.sin(t * 1.3 + seed)]}
      material={m}
    >
      <boxGeometry args={[1.1 * s, 0.7 * s, 0.9 * s]} />
    </mesh>
  );
};

/** ---------- Clouds & birds (shared by yard and street) ---------- */
const Clouds: React.FC<{ t: number; centre: V3; spread: number }> = ({ t, centre, spread }) => {
  return (
    <group>
      {Array.from({ length: 7 }).map((_, i) => {
        const base = ((i * 37) % 100) / 100;
        const x = ((((base * spread * 2 + t * (0.7 + (i % 3) * 0.25)) % (spread * 2)) + spread * 2) % (spread * 2)) - spread;
        return (
          <group key={i} position={[centre[0] + x, centre[1] + (i % 3) * 3, centre[2] + ((i * 53) % 60) - 30]}>
            <mesh>
              <boxGeometry args={[7 + (i % 3) * 2, 1.4, 3.2]} />
              <meshBasicMaterial color="#ffffff" />
            </mesh>
            <mesh position={[1.2, 0.8, 0.2]}>
              <boxGeometry args={[4, 1.3, 2.4]} />
              <meshBasicMaterial color="#f6f9ff" />
            </mesh>
          </group>
        );
      })}
    </group>
  );
};

const Birds: React.FC<{ t: number; centre: V3; span: number }> = ({ t, centre, span }) => {
  const m = useMemo(() => MATS.fabric("#25262a", "bird", 0.8), []);
  return (
    <group>
      {Array.from({ length: 5 }).map((_, i) => {
        const sp = 2.2 + i * 0.5;
        const u = (((t * sp + i * 11) % (span * 2)) + span * 2) % (span * 2);
        const flap = Math.sin(t * 14 + i) * 0.7;
        return (
          <group
            key={i}
            position={[centre[0] - u + span, centre[1] + Math.sin(t * 0.7 + i) * 0.8 + i * 0.6, centre[2] + i * 2.2]}
            rotation={[0, Math.PI / 2, 0]}
          >
            <mesh material={m}>
              <boxGeometry args={[0.18, 0.1, 0.34]} />
            </mesh>
            <mesh position={[-0.2, 0, 0]} rotation={[0, 0, flap]} material={m}>
              <boxGeometry args={[0.34, 0.03, 0.2]} />
            </mesh>
            <mesh position={[0.2, 0, 0]} rotation={[0, 0, -flap]} material={m}>
              <boxGeometry args={[0.34, 0.03, 0.2]} />
            </mesh>
          </group>
        );
      })}
    </group>
  );
};

/** A character walking back and forth on a straight line (good for crowds in the distance). */
const Walker: React.FC<{
  id: CharacterId;
  t: number;
  from: V3;
  to: V3;
  speed: number;
  phase?: number;
}> = ({ id, t, from, to, speed, phase = 0 }) => {
  const len = Math.hypot(to[0] - from[0], to[2] - from[2]);
  const cycle = (t * speed + phase * len) % (len * 2);
  const u = cycle < len ? cycle / len : 2 - cycle / len; // ping-pong
  const dir = cycle < len ? 1 : -1;
  const pos: V3 = [from[0] + (to[0] - from[0]) * u, from[1], from[2] + (to[2] - from[2]) * u];
  const heading = Math.atan2((to[0] - from[0]) * dir, (to[2] - from[2]) * dir);
  return (
    <BlockyCharacter
      character={id}
      position={pos}
      rotationY={heading}
      pose="standing"
      expression="smiling"
      anim={{ t, seed: seedOf(id + from[2]), walk: 1, walkSpeed: speed * 1.1 + 0.7, gesture: 0 }}
    />
  );
};

/** ---------- Schoolyard seen through the classroom windows (x < -3.6) ---------- */
export const SchoolYard: React.FC<{ t: number }> = ({ t }) => {
  const mats = useMemo(
    () => ({
      grass: MATS.grass(),
      path: MATS.sidewalk(),
      court: MATS.fabric("#7d8791", "court", 0.9),
      line: MATS.fabric("#f2f2f2", "court_line", 0.7),
      pole: MATS.paintedMetal("#6a6d73", "yard_pole"),
      board: MATS.fabric("#f5f5f5", "hoop_board", 0.6),
      rim: MATS.paintedMetal("#d35a1e", "hoop_rim"),
      flagR: MATS.fabric("#d3262b", "flag_red", 0.8),
      flagW: MATS.fabric("#f5f5f5", "flag_white", 0.8),
      wall: MATS.houseWall("cream"),
      roof: MATS.terracottaRoof(),
      glass: MATS.paintedMetal("#233245", "yard_window"),
    }),
    [],
  );
  const trees: { p: V3; h: number; s: number; tone: 0 | 1 | 2 }[] = [
    { p: [-6.2, 0, -6.5], h: 2.8, s: 1.1, tone: 0 },
    { p: [-6.0, 0, 1.2], h: 3.2, s: 1.25, tone: 1 },
    { p: [-6.4, 0, 8.0], h: 2.6, s: 1.0, tone: 2 },
    { p: [-9.5, 0, -12], h: 3.4, s: 1.3, tone: 1 },
    { p: [-8.0, 0, 15], h: 3.0, s: 1.2, tone: 0 },
    { p: [-21, 0, -9], h: 3.6, s: 1.4, tone: 2 },
    { p: [-22, 0, 4], h: 3.0, s: 1.2, tone: 0 },
    { p: [-20, 0, 14], h: 3.4, s: 1.3, tone: 1 },
    { p: [-14, 0, -18], h: 3.2, s: 1.2, tone: 0 },
    { p: [-16, 0, 22], h: 3.6, s: 1.4, tone: 2 },
    { p: [-27, 0, -2], h: 4.0, s: 1.6, tone: 1 },
    { p: [-30, 0, 12], h: 3.6, s: 1.4, tone: 0 },
  ];
  return (
    <group>
      <mesh position={[-40, -0.03, 0]} rotation={[-Math.PI / 2, 0, 0]} material={mats.grass} receiveShadow>
        <planeGeometry args={[80, 90]} />
      </mesh>
      {/* concrete walkway along the classroom */}
      <mesh position={[-5.0, 0.01, 0]} rotation={[-Math.PI / 2, 0, 0]} material={mats.path} receiveShadow>
        <planeGeometry args={[2.2, 60]} />
      </mesh>
      {/* basketball court */}
      <mesh position={[-15, 0.015, 4]} rotation={[-Math.PI / 2, 0, 0]} material={mats.court} receiveShadow>
        <planeGeometry args={[9, 14]} />
      </mesh>
      <mesh position={[-15, 0.02, 4]} rotation={[-Math.PI / 2, 0, 0]} material={mats.line}>
        <planeGeometry args={[0.1, 14]} />
      </mesh>
      <mesh position={[-15, 0.02, 4]} rotation={[-Math.PI / 2, 0, 0]} material={mats.line}>
        <ringGeometry args={[1.4, 1.5, 24]} />
      </mesh>
      {[-1, 1].map((sx) => (
        <group key={sx} position={[-15, 0, 4 + sx * 6.6]}>
          <mesh position={[0, 1.6, 0]} material={mats.pole}>
            <boxGeometry args={[0.12, 3.2, 0.12]} />
          </mesh>
          <mesh position={[0, 3.0, -sx * 0.25]} material={mats.board}>
            <boxGeometry args={[1.5, 1.0, 0.06]} />
          </mesh>
          <mesh position={[0, 2.75, -sx * 0.55]} material={mats.rim}>
            <boxGeometry args={[0.4, 0.04, 0.4]} />
          </mesh>
        </group>
      ))}
      {/* flag pole */}
      <group position={[-8.2, 0, -3]}>
        <mesh position={[0, 3, 0]} material={mats.pole}>
          <boxGeometry args={[0.1, 6, 0.1]} />
        </mesh>
        <group position={[0.04, 5.4, 0.55]} rotation={[0, 0.12 * Math.sin(t * 1.4), 0]}>
          <mesh position={[0, 0.2, 0]} material={mats.flagR}>
            <boxGeometry args={[0.05, 0.4, 1.0]} />
          </mesh>
          <mesh position={[0, -0.2, 0]} material={mats.flagW}>
            <boxGeometry args={[0.05, 0.4, 1.0]} />
          </mesh>
        </group>
      </group>
      {/* the other school building across the yard */}
      <group position={[-34, 0, 0]}>
        <mesh position={[0, 2.4, 0]} material={mats.wall}>
          <boxGeometry args={[7, 4.8, 46]} />
        </mesh>
        <mesh position={[0, 5.3, 0]} material={mats.roof}>
          <boxGeometry args={[8, 1.2, 48]} />
        </mesh>
        {Array.from({ length: 10 }).map((_, i) => (
          <mesh key={i} position={[3.55, 2.6, -20 + i * 4.4]} material={mats.glass}>
            <boxGeometry args={[0.05, 1.3, 2.2]} />
          </mesh>
        ))}
      </group>

      {trees.map((tr, i) => (
        <Tree key={i} pos={tr.p} h={tr.h} s={tr.s} t={t} seed={i * 1.7} tone={tr.tone} />
      ))}
      {Array.from({ length: 12 }).map((_, i) => (
        <Bush key={i} pos={[-4.4, 0, -9 + i * 1.9]} s={0.8 + (i % 3) * 0.25} t={t} seed={i * 0.9} />
      ))}

      {/* kids playing: some on the court, some walking the path */}
      <Walker id="extra_b1" t={t} from={[-12.5, 0, -1]} to={[-17.5, 0, 9]} speed={2.4} phase={0} />
      <Walker id="fuad" t={t} from={[-17.5, 0, 8]} to={[-12.8, 0, -0.5]} speed={2.1} phase={0.4} />
      <Walker id="extra_g1" t={t} from={[-13, 0, 2]} to={[-17, 0, 6]} speed={1.7} phase={0.2} />
      <Walker id="rusdi" t={t} from={[-16, 0, 9]} to={[-13.5, 0, 1]} speed={2.6} phase={0.7} />
      <Walker id="student_b" t={t} from={[-5.0, 0, -8]} to={[-5.0, 0, 12]} speed={1.1} phase={0.3} />
      <Walker id="student_a" t={t} from={[-5.3, 0, 13]} to={[-5.3, 0, -7]} speed={1.0} phase={0.1} />
      <Walker id="extra_g2" t={t} from={[-9.5, 0, 2]} to={[-9.5, 0, 14]} speed={0.95} phase={0.6} />

      <Clouds t={t} centre={[-50, 24, 0]} spread={60} />
      <Birds t={t} centre={[-14, 8, -6]} span={34} />
    </group>
  );
};

/** ---------- Corridor outside the classroom door (x > 3.6, doorway z 1.0 to 3.4) ---------- */
export const Corridor: React.FC<{ t: number }> = ({ t }) => {
  const mats = useMemo(
    () => ({
      floor: MATS.sidewalk(),
      wall: MATS.houseWall("cream"),
      plant: MATS.fabric("#3f7d34", "corridor_plant", 0.9),
      pot: MATS.paintedMetal("#8a4b2d", "pot"),
    }),
    [],
  );
  return (
    <group>
      <mesh position={[7.2, 0.01, 0]} rotation={[-Math.PI / 2, 0, 0]} material={mats.floor} receiveShadow>
        <planeGeometry args={[7, 40]} />
      </mesh>
      <mesh position={[10.6, 1.6, 0]} material={mats.wall} receiveShadow>
        <boxGeometry args={[0.2, 3.2, 40]} />
      </mesh>
      <mesh position={[7.2, 3.2, 0]} material={mats.wall}>
        <boxGeometry args={[7, 0.2, 40]} />
      </mesh>
      {[-3, 0.5, 5.5].map((z, i) => (
        <group key={i} position={[9.9, 0, z]}>
          <mesh position={[0, 0.25, 0]} material={mats.pot}>
            <boxGeometry args={[0.5, 0.5, 0.5]} />
          </mesh>
          <mesh position={[0, 0.85, 0]} rotation={[0, i, 0.03 * Math.sin(t + i)]} material={mats.plant}>
            <boxGeometry args={[0.7, 0.8, 0.7]} />
          </mesh>
        </group>
      ))}
      <Walker id="extra_g2" t={t} from={[6, 0, -4]} to={[6, 0, 9]} speed={0.9} phase={0.3} />
      <Walker id="extra_b1" t={t} from={[7.3, 0, 9]} to={[7.3, 0, -3]} speed={1.2} phase={0.1} />
      <Walker id="student_a" t={t} from={[8.2, 0, 0.5]} to={[8.2, 0, 7]} speed={0.8} phase={0.8} />
    </group>
  );
};

/** ---------- Street life: trees, people on the sidewalks, motorbikes, clouds, birds ---------- */
const Motorbike: React.FC<{ t: number; x: number; speed: number; phase: number; rider: CharacterId }> = ({
  t,
  x,
  speed,
  phase,
  rider,
}) => {
  const m = useMemo(
    () => ({
      body: MATS.paintedMetal("#b02020", "bike_body"),
      dark: MATS.paintedMetal("#202226", "bike_dark"),
    }),
    [],
  );
  const range = 70;
  const u = (((t * speed + phase * range) % range) + range) % range;
  const z = 10 - u;
  return (
    <group position={[x, 0, z]} rotation={[0, Math.PI, 0]}>
      <mesh position={[0, 0.45, 0]} material={m.body}>
        <boxGeometry args={[0.32, 0.3, 1.1]} />
      </mesh>
      <mesh position={[0, 0.85, 0.38]} rotation={[0.2, 0, 0]} material={m.dark}>
        <boxGeometry args={[0.55, 0.06, 0.06]} />
      </mesh>
      {[-0.55, 0.55].map((wz) => (
        <mesh key={wz} position={[0, 0.28, wz]} rotation={[0, 0, Math.PI / 2]} material={m.dark}>
          <cylinderGeometry args={[0.28, 0.28, 0.12, 12]} />
        </mesh>
      ))}
      <BlockyCharacter
        character={rider}
        position={[0, 0.38, -0.1]}
        rotationY={0}
        pose="sitting"
        expression="neutral"
        scale={0.95}
        anim={{ t, seed: seedOf(rider), gesture: 0 }}
      />
    </group>
  );
};

export const StreetLife: React.FC<{ t: number }> = ({ t }) => {
  const treeZ = Array.from({ length: 14 }).map((_, i) => 4 - i * 5.5);
  return (
    <group>
      {treeZ.map((z, i) => (
        <React.Fragment key={i}>
          <Tree pos={[-5.4 - (i % 2) * 0.6, 0, z]} h={2.4 + (i % 3) * 0.5} s={1 + (i % 3) * 0.12} t={t} seed={i * 1.3} tone={(i % 3) as 0 | 1 | 2} />
          <Tree pos={[5.5 + ((i + 1) % 2) * 0.6, 0, z - 2.2]} h={2.6 + ((i + 1) % 3) * 0.4} s={1.05 + (i % 2) * 0.15} t={t} seed={i * 2.1 + 3} tone={((i + 1) % 3) as 0 | 1 | 2} />
        </React.Fragment>
      ))}
      {/* pedestrians on both sidewalks */}
      <Walker id="extra_g1" t={t} from={[-3.45, 0.12, 6]} to={[-3.45, 0.12, -40]} speed={1.1} phase={0.1} />
      <Walker id="extra_g2" t={t} from={[-3.0, 0.12, -30]} to={[-3.0, 0.12, 8]} speed={0.9} phase={0.5} />
      <Walker id="student_a" t={t} from={[3.45, 0.12, 8]} to={[3.45, 0.12, -38]} speed={1.0} phase={0.3} />
      <Walker id="student_b" t={t} from={[3.8, 0.12, -36]} to={[3.8, 0.12, 6]} speed={1.2} phase={0.7} />
      <Walker id="paksuki" t={t} from={[-3.7, 0.12, -10]} to={[-3.7, 0.12, -45]} speed={0.8} phase={0.2} />
      <Walker id="extra_b1" t={t} from={[3.2, 0.12, -5]} to={[3.2, 0.12, -40]} speed={1.3} phase={0.9} />
      <Motorbike t={t} x={1.3} speed={6.5} phase={0.2} rider="extra_b1" />
      <Motorbike t={t} x={-1.3} speed={5.2} phase={0.75} rider="fuad" />
      <Clouds t={t} centre={[0, 26, -60]} spread={70} />
      <Birds t={t} centre={[0, 9, -14]} span={32} />
    </group>
  );
};
