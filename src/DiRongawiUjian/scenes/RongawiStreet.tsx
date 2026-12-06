import React, { useMemo } from "react";
import { MATS } from "../materials/proceduralMaterials";

type HouseSpec = {
  x: number;
  z: number;
  rotY: number;
  variant: "cream" | "sage" | "peach" | "blue" | "ochre";
  width: number;
  depth: number;
};

const HOUSES: HouseSpec[] = [
  { x: -8.5, z: -6, rotY: Math.PI / 2, variant: "cream", width: 5.5, depth: 5.0 },
  { x: -8.5, z: -16, rotY: Math.PI / 2, variant: "sage", width: 5.5, depth: 5.2 },
  { x: -8.5, z: -26, rotY: Math.PI / 2, variant: "peach", width: 5.5, depth: 4.8 },
  { x: -8.5, z: -36, rotY: Math.PI / 2, variant: "blue", width: 5.5, depth: 5.0 },
  { x: -8.5, z: -48, rotY: Math.PI / 2, variant: "ochre", width: 5.5, depth: 5.2 },
  { x: 8.8, z: -22, rotY: -Math.PI / 2, variant: "ochre", width: 5.5, depth: 5.0 },
  { x: 8.8, z: -33, rotY: -Math.PI / 2, variant: "cream", width: 5.5, depth: 5.0 },
  { x: 8.8, z: -44, rotY: -Math.PI / 2, variant: "sage", width: 5.5, depth: 5.2 },
];

export const RongawiStreet: React.FC = () => {
  const mats = useMemo(
    () => ({
      asphalt: MATS.asphalt(),
      sidewalk: MATS.sidewalk(),
      grass: MATS.grass(),
      roof: MATS.terracottaRoof(),
      pole: MATS.paintedMetal("#5a5c60", "pole"),
      wire: MATS.hair("#1c1d20", "wire"),
      fence: MATS.houseWall("cream"),
      stripe: MATS.paper(),
      winGlass: MATS.paintedMetal("#233245", "window_dark"),
      winFrame: MATS.houseWall("cream"),
      schoolWall: MATS.classroomWall(),
      schoolSign: MATS.paintedMetal("#1e3a6e", "school_sign"),
    }),
    [],
  );

  return (
    <group>
      {/* Ground grass base */}
      <mesh position={[0, -0.02, -30]} rotation={[-Math.PI / 2, 0, 0]} material={mats.grass} receiveShadow>
        <planeGeometry args={[120, 140]} />
      </mesh>

      {/* Asphalt road stretching down the street */}
      <mesh position={[0, 0.01, -30]} rotation={[-Math.PI / 2, 0, 0]} material={mats.asphalt} receiveShadow>
        <planeGeometry args={[5.4, 120]} />
      </mesh>

      {/* Dashed road stripes */}
      {Array.from({ length: 18 }).map((_, i) => (
        <mesh
          key={`stripe-${i}`}
          position={[0, 0.018, 10 - i * 4.5]}
          rotation={[-Math.PI / 2, 0, 0]}
          material={mats.stripe}
          receiveShadow
        >
          <planeGeometry args={[0.14, 2.0]} />
        </mesh>
      ))}

      {/* Left & Right concrete sidewalks */}
      {[-3.45, 3.45].map((sx, idx) => (
        <mesh key={`sw-${idx}`} position={[sx, 0.06, -30]} material={mats.sidewalk} receiveShadow>
          <boxGeometry args={[1.5, 0.12, 120]} />
        </mesh>
      ))}

      {/* White picket fences along both sides */}
      {[-4.25, 4.25].map((fx, sideIdx) => (
        <group key={`fence-${sideIdx}`}>
          <mesh position={[fx, 0.48, -32]} material={mats.fence} castShadow receiveShadow>
            <boxGeometry args={[0.08, 0.1, 70]} />
          </mesh>
          <mesh position={[fx, 0.85, -32]} material={mats.fence} castShadow receiveShadow>
            <boxGeometry args={[0.08, 0.1, 70]} />
          </mesh>
          {Array.from({ length: 44 }).map((_, pi) => (
            <mesh
              key={`post-${sideIdx}-${pi}`}
              position={[fx, 0.55, 2 - pi * 1.6]}
              material={mats.fence}
              castShadow
              receiveShadow
            >
              <boxGeometry args={[0.1, 1.1, 0.14]} />
            </mesh>
          ))}
        </group>
      ))}

      {/* Neighborhood houses */}
      {HOUSES.map((h, i) => {
        const wallMat = MATS.houseWall(h.variant);
        return (
          <group key={`house-${i}`} position={[h.x, 0, h.z]} rotation={[0, h.rotY, 0]}>
            {/* Body */}
            <mesh position={[0, 1.85, 0]} material={wallMat} castShadow receiveShadow>
              <boxGeometry args={[h.width, 3.7, h.depth]} />
            </mesh>
            {/* Pitched terracotta roof */}
            <mesh
              position={[0, 4.45, 0]}
              rotation={[0, Math.PI / 4, 0]}
              material={mats.roof}
              castShadow
              receiveShadow
            >
              <coneGeometry args={[Math.max(h.width, h.depth) * 0.82, 1.9, 4]} />
            </mesh>
            {/* Front window & door */}
            <mesh position={[-1.1, 2.0, h.depth / 2 + 0.04]} material={mats.winFrame} castShadow>
              <boxGeometry args={[1.3, 1.1, 0.08]} />
            </mesh>
            <mesh position={[-1.1, 2.0, h.depth / 2 + 0.09]} material={mats.winGlass}>
              <boxGeometry args={[1.05, 0.88, 0.03]} />
            </mesh>
            <mesh position={[1.1, 1.15, h.depth / 2 + 0.04]} material={MATS.teacherTeak()} castShadow>
              <boxGeometry args={[0.95, 2.3, 0.08]} />
            </mesh>
          </group>
        );
      })}

      {/* SMPN RONGAWI School Building on right side (z = -6 to -16) */}
      <group position={[9.2, 0, -10.5]}>
        <mesh position={[0, 2.2, 0]} material={mats.schoolWall} castShadow receiveShadow>
          <boxGeometry args={[7.2, 4.4, 11.5]} />
        </mesh>
        <mesh position={[0, 5.2, 0]} rotation={[0, Math.PI / 4, 0]} material={mats.roof} castShadow>
          <coneGeometry args={[7.8, 2.1, 4]} />
        </mesh>
        {/* School signboard facing the street */}
        <mesh position={[-3.7, 3.55, 0]} material={mats.schoolSign} castShadow>
          <boxGeometry args={[0.16, 0.9, 5.4]} />
        </mesh>
        {/* School windows */}
        {[-3.2, 0, 3.2].map((wz, wi) => (
          <group key={`swin-${wi}`} position={[-3.65, 2.1, wz]}>
            <mesh material={mats.winFrame}>
              <boxGeometry args={[0.12, 1.35, 1.9]} />
            </mesh>
            <mesh position={[-0.05, 0, 0]} material={mats.winGlass}>
              <boxGeometry args={[0.06, 1.1, 1.65]} />
            </mesh>
          </group>
        ))}
        {/* Courtyard concrete apron */}
        <mesh position={[-4.5, 0.04, 0]} material={mats.sidewalk} receiveShadow>
          <boxGeometry args={[2.2, 0.08, 11.5]} />
        </mesh>
      </group>

      {/* Utility poles & wires */}
      {[-10, -24, -38, -52].map((pz, idx) => (
        <group key={`pole-${idx}`} position={[-3.95, 0, pz]}>
          <mesh position={[0, 3.6, 0]} material={mats.pole} castShadow>
            <cylinderGeometry args={[0.11, 0.14, 7.2, 10]} />
          </mesh>
          <mesh position={[0, 6.7, 0]} material={mats.pole} castShadow>
            <boxGeometry args={[1.4, 0.12, 0.12]} />
          </mesh>
        </group>
      ))}
      <mesh position={[-3.95, 6.65, -31]} material={mats.wire}>
        <boxGeometry args={[0.03, 0.03, 56]} />
      </mesh>
      <mesh position={[-3.35, 6.65, -31]} material={mats.wire}>
        <boxGeometry args={[0.03, 0.03, 56]} />
      </mesh>

      {/* Distant green hills matching reference */}
      <mesh position={[-18, -3.5, -88]} scale={[1.4, 0.55, 1.0]} material={mats.grass} receiveShadow>
        <sphereGeometry args={[24, 24, 16]} />
      </mesh>
      <mesh position={[20, -4.5, -92]} scale={[1.5, 0.6, 1.0]} material={mats.grass} receiveShadow>
        <sphereGeometry args={[28, 24, 16]} />
      </mesh>
    </group>
  );
};
