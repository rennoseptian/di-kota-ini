import React, { useMemo } from "react";
import { MATS } from "../materials/proceduralMaterials";

type ChickenProps = {
  position?: [number, number, number];
  rotationY?: number;
  headYaw?: number;
  scale?: number;
};

/**
 * Blocky kampung chicken for "Ayam di halaman sekolah, ikut menoleh."
 */
export const Chicken: React.FC<ChickenProps> = ({
  position = [0, 0, 0],
  rotationY = 0,
  headYaw = 0,
  scale = 1,
}) => {
  const mats = useMemo(
    () => ({
      body: MATS.chickenFeather("#ede6d5", "chicken_white"),
      wing: MATS.chickenFeather("#d7c6a8", "chicken_wing"),
      comb: MATS.fabric("#c82626", "chicken_comb", 0.15),
      beak: MATS.fabric("#e09f24", "chicken_beak", 0.12),
      eye: MATS.hair("#151414", "chicken_eye"),
    }),
    [],
  );

  return (
    <group position={position} rotation={[0, rotationY, 0]} scale={scale}>
      {/* Legs */}
      <mesh position={[-0.06, 0.09, 0]} material={mats.beak} castShadow>
        <boxGeometry args={[0.03, 0.18, 0.03]} />
      </mesh>
      <mesh position={[0.06, 0.09, 0]} material={mats.beak} castShadow>
        <boxGeometry args={[0.03, 0.18, 0.03]} />
      </mesh>
      {/* Body */}
      <mesh position={[0, 0.26, 0]} material={mats.body} castShadow receiveShadow>
        <boxGeometry args={[0.24, 0.2, 0.34]} />
      </mesh>
      {/* Wings */}
      <mesh position={[-0.14, 0.27, 0]} material={mats.wing} castShadow>
        <boxGeometry args={[0.04, 0.14, 0.22]} />
      </mesh>
      <mesh position={[0.14, 0.27, 0]} material={mats.wing} castShadow>
        <boxGeometry args={[0.04, 0.14, 0.22]} />
      </mesh>
      {/* Tail */}
      <mesh position={[0, 0.38, -0.18]} rotation={[0.4, 0, 0]} material={mats.wing} castShadow>
        <boxGeometry args={[0.14, 0.14, 0.08]} />
      </mesh>
      {/* Head turning toward classroom! */}
      <group position={[0, 0.42, 0.14]} rotation={[0, headYaw, 0]}>
        <mesh material={mats.body} castShadow>
          <boxGeometry args={[0.16, 0.16, 0.16]} />
        </mesh>
        <mesh position={[0, 0.1, 0]} material={mats.comb} castShadow>
          <boxGeometry args={[0.04, 0.07, 0.1]} />
        </mesh>
        <mesh position={[0, -0.01, 0.11]} material={mats.beak} castShadow>
          <boxGeometry args={[0.06, 0.05, 0.08]} />
        </mesh>
        <mesh position={[-0.082, 0.02, 0.04]} material={mats.eye}>
          <boxGeometry args={[0.01, 0.03, 0.03]} />
        </mesh>
        <mesh position={[0.082, 0.02, 0.04]} material={mats.eye}>
          <boxGeometry args={[0.01, 0.03, 0.03]} />
        </mesh>
      </group>
    </group>
  );
};
