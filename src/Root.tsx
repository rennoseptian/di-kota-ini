import React from "react";
import { Composition } from "remotion";
import {
  Babak1,
  BABAK1_DURATION_FRAMES,
  BABAK1_FPS,
} from "./DiKotaIni/Babak1";

/**
 * Portrait standar (9:16) untuk Shorts / Reels / TikTok.
 * Durasi diturunkan dari aset audio (18 detik x 30 FPS = 540 frame),
 * dihitung di satu tempat (Babak1.tsx) supaya Root dan komponen
 * tidak pernah berbeda angka.
 */
export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Composition
        id="Babak1"
        component={Babak1}
        durationInFrames={BABAK1_DURATION_FRAMES}
        fps={BABAK1_FPS}
        width={1080}
        height={1920}
      />
    </>
  );
};
