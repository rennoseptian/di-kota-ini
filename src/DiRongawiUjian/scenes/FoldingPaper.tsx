import React, { useMemo } from "react";
import { MATS } from "../materials/proceduralMaterials";
import { smooth } from "../choreography/motion";

type FoldingPaperProps = {
  /** Seconds since the folding scene started. */
  sec: number;
  /** When each of the three folds starts (seconds). */
  folds: [number, number, number];
  /** How long one fold takes (seconds). */
  foldDur?: number;
  /** Desk-top position of the sheet's centre. */
  position: [number, number, number];
};

const W = 0.3; // sheet width  (x)
const H = 0.21; // sheet depth  (z)
const T = 0.004; // layer thickness

/**
 * A sheet that is folded in half three times: along its width, then along its depth, then along
 * its width again, ending as a small tidy packet. Each fold hinges the moving half around the top
 * of the stack beneath it so layers never pass through each other.
 */
export const FoldingPaper: React.FC<FoldingPaperProps> = ({ sec, folds, foldDur = 0.3, position }) => {
  const mat = useMemo(() => MATS.fabric("#f7f7f2", "paper_fold", 0.6), []);
  const line = useMemo(() => MATS.fabric("#8fa8d8", "paper_line", 0.8), []);
  const p1 = smooth((sec - folds[0]) / foldDur);
  const p2 = smooth((sec - folds[1]) / foldDur);
  const p3 = smooth((sec - folds[2]) / foldDur);

  const box = (w: number, h: number, d: number, x: number, y: number, z: number, key: string) => (
    <mesh key={key} position={[x, y, z]} material={mat} castShadow receiveShadow>
      <boxGeometry args={[w, h, d]} />
    </mesh>
  );

  let content: React.ReactNode;
  if (p1 <= 0) {
    content = (
      <>
        {box(W, T, H, 0, T / 2, 0, "sheet")}
        {[-0.05, -0.015, 0.02, 0.055].map((z) => (
          <mesh key={z} position={[0, T + 0.0003, z]} rotation={[-Math.PI / 2, 0, 0]} material={line}>
            <planeGeometry args={[W * 0.8, 0.003]} />
          </mesh>
        ))}
      </>
    );
  } else if (p2 <= 0) {
    // Fold 1: the right half flips over the left half (hinge: z axis through x = 0)
    content = (
      <>
        {box(W / 2, T, H, -W / 4, T / 2, 0, "s1-static")}
        <group position={[0, T, 0]} rotation={[0, 0, Math.PI * p1]}>
          {box(W / 2, T, H, W / 4, -T / 2, 0, "s1-move")}
        </group>
      </>
    );
  } else if (p3 <= 0) {
    // Fold 2: the front half flips over the back half (hinge: x axis through z = 0)
    content = (
      <>
        {box(W / 2, 2 * T, H / 2, -W / 4, T, -H / 4, "s2-static")}
        <group position={[-W / 4, 2 * T, 0]} rotation={[-Math.PI * p2, 0, 0]}>
          {box(W / 2, 2 * T, H / 2, 0, -T, H / 4, "s2-move")}
        </group>
      </>
    );
  } else {
    // Fold 3: the right half flips over the left half again (hinge at x = -W/4)
    content = (
      <>
        {box(W / 4, 4 * T, H / 2, -W * 0.375, 2 * T, -H / 4, "s3-static")}
        <group position={[-W / 4, 4 * T, -H / 4]} rotation={[0, 0, Math.PI * p3]}>
          {box(W / 4, 4 * T, H / 2, W / 8, -2 * T, 0, "s3-move")}
        </group>
      </>
    );
  }

  return <group position={position}>{content}</group>;
};
