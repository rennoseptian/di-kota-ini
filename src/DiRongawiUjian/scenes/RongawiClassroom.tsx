import React, { useMemo } from "react";
import * as THREE from "three";
import {
  getCheatNoteMaterial,
  getWhiteboardMaterial,
  MATS,
} from "../materials/proceduralMaterials";

type RongawiClassroomProps = {
  whiteboardMode?: "normal" | "avg90" | "avg41" | "exambro";
  alarmFlash?: number;
  showCheatNoteOnDesk?: boolean;
  clockMinute?: number;
};

const StudentDesk: React.FC<{
  position: [number, number, number];
  woodMat: THREE.MeshStandardMaterial;
  metalMat: THREE.MeshStandardMaterial;
}> = ({ position, woodMat, metalMat }) => (
  <group position={position}>
    {/* Desk tabletop */}
    <mesh position={[0, 0.72, 0]} material={woodMat} castShadow receiveShadow>
      <boxGeometry args={[1.05, 0.06, 0.62]} />
    </mesh>
    {/* Desk legs */}
    {[
      [-0.46, -0.25],
      [0.46, -0.25],
      [-0.46, 0.25],
      [0.46, 0.25],
    ].map(([lx, lz], i) => (
      <mesh key={i} position={[lx, 0.35, lz]} material={metalMat} castShadow>
        <boxGeometry args={[0.06, 0.7, 0.06]} />
      </mesh>
    ))}
    {/* Chair behind desk (+z) */}
    <group position={[0, 0, 0.56]}>
      <mesh position={[0, 0.42, 0]} material={woodMat} castShadow receiveShadow>
        <boxGeometry args={[0.52, 0.05, 0.46]} />
      </mesh>
      <mesh position={[0, 0.74, 0.2]} material={woodMat} castShadow receiveShadow>
        <boxGeometry args={[0.52, 0.52, 0.05]} />
      </mesh>
      {[
        [-0.22, -0.18],
        [0.22, -0.18],
        [-0.22, 0.18],
        [0.22, 0.18],
      ].map(([cx, cz], i) => (
        <mesh key={i} position={[cx, 0.21, cz]} material={metalMat} castShadow>
          <boxGeometry args={[0.045, 0.42, 0.045]} />
        </mesh>
      ))}
    </group>
  </group>
);

export const DESK_POSITIONS: [number, number, number][] = [
  [-1.6, 0, -1.2],
  [0, 0, -1.2],
  [1.6, 0, -1.2],
  [-1.6, 0, 0.4],
  [0, 0, 0.4],
  [1.6, 0, 0.4],
  [-1.6, 0, 2.0],
  [0, 0, 2.0],
  [1.6, 0, 2.0],
];

export const RongawiClassroom: React.FC<RongawiClassroomProps> = ({
  whiteboardMode = "normal",
  alarmFlash = 0,
  showCheatNoteOnDesk = false,
  clockMinute = 14,
}) => {
  const mats = useMemo(
    () => ({
      wall: MATS.classroomWall(),
      dado: MATS.classroomDado(),
      floor: MATS.concreteFloor(),
      ceiling: MATS.ceilingPlaster(),
      oak: MATS.deskOak(),
      teak: MATS.teacherTeak(),
      metal: MATS.paintedMetal("#484c52", "desk_frame"),
      frame: MATS.paintedMetal("#888c92", "board_frame"),
      bookRed: MATS.fabric("#c2322b", "book_red", 0.12),
      bookBlue: MATS.fabric("#2759a8", "book_blue", 0.12),
      clockFace: MATS.paper(),
      clockHand: MATS.hair("#171717", "clock_hand"),
      sock: MATS.fabric("#eceae4", "sock", 0.26),
      cheatNote: getCheatNoteMaterial(),
      lamp: new THREE.MeshStandardMaterial({
        color: "#fffcf2",
        emissive: new THREE.Color("#fff6de"),
        emissiveIntensity: 1.5,
        roughness: 0.35,
      }),
    }),
    [],
  );

  const whiteboardMat = useMemo(() => getWhiteboardMaterial(whiteboardMode), [whiteboardMode]);

  const alarmLightColor = alarmFlash > 0.1 ? "#ff2626" : "#fff5e2";

  return (
    <group>
      {/* Floor */}
      <mesh position={[0, 0, 0]} rotation={[-Math.PI / 2, 0, 0]} material={mats.floor} receiveShadow>
        <planeGeometry args={[7.2, 9.2]} />
      </mesh>

      {/* Ceiling */}
      <mesh position={[0, 3.25, 0]} rotation={[Math.PI / 2, 0, 0]} material={mats.ceiling} receiveShadow>
        <planeGeometry args={[7.2, 9.2]} />
      </mesh>

      {/* Ceiling beams & light fixtures */}
      {[-2.2, 0.4, 2.8].map((bz, i) => (
        <group key={`beam-${i}`} position={[0, 3.12, bz]}>
          <mesh material={mats.wall}>
            <boxGeometry args={[7.2, 0.24, 0.28]} />
          </mesh>
          <mesh position={[-1.4, -0.1, 0.4]} material={mats.lamp}>
            <boxGeometry args={[1.3, 0.04, 0.22]} />
          </mesh>
          <mesh position={[1.4, -0.1, 0.4]} material={mats.lamp}>
            <boxGeometry args={[1.3, 0.04, 0.22]} />
          </mesh>
        </group>
      ))}

      {/* Front Wall (z = -4.2) */}
      <mesh position={[0, 1.62, -4.2]} material={mats.wall} receiveShadow>
        <boxGeometry args={[7.2, 3.25, 0.2]} />
      </mesh>
      <mesh position={[0, 0.45, -4.08]} material={mats.dado} receiveShadow>
        <boxGeometry args={[7.2, 0.9, 0.04]} />
      </mesh>

      {/* Back Wall (z = 4.2) */}
      <mesh position={[0, 1.62, 4.2]} material={mats.wall} receiveShadow>
        <boxGeometry args={[7.2, 3.25, 0.2]} />
      </mesh>

      {/* Right Wall (x = 3.5) with doorway */}
      <mesh position={[3.5, 1.62, -1.6]} material={mats.wall} receiveShadow>
        <boxGeometry args={[0.2, 3.25, 5.2]} />
      </mesh>
      <mesh position={[3.5, 2.7, 2.2]} material={mats.wall} receiveShadow>
        <boxGeometry args={[0.2, 1.1, 2.4]} />
      </mesh>
      <mesh position={[3.5, 1.62, 3.8]} material={mats.wall} receiveShadow>
        <boxGeometry args={[0.2, 3.25, 0.8]} />
      </mesh>

      {/* Left Wall (x = -3.5) with 3 sunlit window openings so real sun & sky bounce inside! */}
      <mesh position={[-3.5, 0.5, 0]} material={mats.wall} receiveShadow>
        <boxGeometry args={[0.2, 1.0, 8.6]} />
      </mesh>
      <mesh position={[-3.5, 2.85, 0]} material={mats.wall} receiveShadow>
        <boxGeometry args={[0.2, 0.8, 8.6]} />
      </mesh>
      {[-3.6, -1.2, 1.2, 3.6].map((pz, i) => (
        <mesh key={`pillar-${i}`} position={[-3.5, 1.72, pz]} material={mats.wall} castShadow receiveShadow>
          <boxGeometry args={[0.22, 1.48, 0.65]} />
        </mesh>
      ))}

      {/* Window frames: each opening gets a "+" (mullion + transom) and a clear glass pane */}
      {[-2.4, 0, 2.4].map((cz, i) => (
        <group key={`window-${i}`} position={[-3.5, 1.725, cz]}>
          <mesh material={mats.frame} castShadow>
            <boxGeometry args={[0.12, 1.45, 0.07]} />
          </mesh>
          <mesh material={mats.frame} castShadow>
            <boxGeometry args={[0.12, 0.07, 1.75]} />
          </mesh>
          {[-0.725, 0.725].map((dy) => (
            <mesh key={dy} position={[0, dy, 0]} material={mats.frame} castShadow>
              <boxGeometry args={[0.14, 0.07, 1.75]} />
            </mesh>
          ))}
          {[-0.875, 0.875].map((dz) => (
            <mesh key={dz} position={[0, 0, dz]} material={mats.frame} castShadow>
              <boxGeometry args={[0.14, 1.45, 0.07]} />
            </mesh>
          ))}
          <mesh rotation={[0, Math.PI / 2, 0]}>
            <planeGeometry args={[1.75, 1.45]} />
            <meshPhysicalMaterial
              color="#d4eaff"
              transparent
              opacity={0.1}
              roughness={0.04}
              metalness={0}
              depthWrite={false}
              side={2}
            />
          </mesh>
        </group>
      ))}

      {/* Whiteboard + tray */}
      <mesh position={[0.2, 1.85, -4.06]} material={whiteboardMat} receiveShadow>
        <boxGeometry args={[4.4, 1.55, 0.05]} />
      </mesh>
      <mesh position={[0.2, 1.06, -4.02]} material={mats.frame} castShadow>
        <boxGeometry args={[4.5, 0.07, 0.12]} />
      </mesh>

      {/* Analog Wall Clock above whiteboard */}
      <group position={[0.2, 2.86, -4.04]}>
        <mesh rotation={[Math.PI / 2, 0, 0]} material={mats.frame} castShadow>
          <cylinderGeometry args={[0.24, 0.24, 0.06, 24]} />
        </mesh>
        <mesh position={[0, 0, 0.032]} rotation={[Math.PI / 2, 0, 0]} material={mats.clockFace}>
          <cylinderGeometry args={[0.21, 0.21, 0.01, 24]} />
        </mesh>
        <mesh
          position={[0, 0.05, 0.042]}
          rotation={[0, 0, -((clockMinute / 60) * Math.PI * 2)]}
          material={mats.clockHand}
        >
          <boxGeometry args={[0.02, 0.14, 0.01]} />
        </mesh>
      </group>

      {/* Teacher's Desk (front-left) with stacked books */}
      <group position={[-1.85, 0, -2.85]}>
        <mesh position={[0, 0.44, 0]} material={mats.teak} castShadow receiveShadow>
          <boxGeometry args={[1.45, 0.88, 0.82]} />
        </mesh>
        <mesh position={[-0.45, 0.94, 0.1]} material={mats.bookBlue} castShadow>
          <boxGeometry args={[0.28, 0.1, 0.36]} />
        </mesh>
        <mesh position={[-0.45, 1.04, 0.08]} rotation={[0, 0.12, 0]} material={mats.bookRed} castShadow>
          <boxGeometry args={[0.26, 0.09, 0.34]} />
        </mesh>
      </group>

      {/* 3x3 Student Desks */}
      {DESK_POSITIONS.map((pos, i) => (
        <StudentDesk key={`desk-${i}`} position={pos} woodMat={mats.oak} metalMat={mats.metal} />
      ))}

      {/* Cheat note + sock prop on front desk when scene shows paper cheating */}
      {showCheatNoteOnDesk && (
        <group position={[-1.48, 0.76, -1.2]}>
          <mesh rotation={[-Math.PI / 2, 0, 0.22]} material={mats.cheatNote} castShadow>
            <boxGeometry args={[0.24, 0.18, 0.012]} />
          </mesh>
          <mesh position={[-0.24, 0.03, 0.05]} rotation={[0, 0.4, 0]} material={mats.sock} castShadow>
            <boxGeometry args={[0.14, 0.06, 0.28]} />
          </mesh>
        </group>
      )}

      {/* Subtle red emergency alarm pulse indicator light on phone when alarm triggers */}
      {alarmFlash > 0.1 && (
        <pointLight
          position={[-1.5, 1.15, -1.1]}
          color={alarmLightColor}
          intensity={alarmFlash * 2.2}
          distance={5}
        />
      )}
    </group>
  );
};
