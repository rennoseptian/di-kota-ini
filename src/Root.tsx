import React from "react";
import { Composition } from "remotion";
import {
  Babak1,
  BABAK1_DURATION_FRAMES,
  BABAK1_FPS,
} from "./DiKotaIni/Babak1";
import {
  DiRongawiUjian,
  UJIAN_DURATION_FRAMES,
  UJIAN_FPS,
} from "./DiRongawiUjian/DiRongawiUjian";

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Composition
        id="DiRongawiUjian"
        component={DiRongawiUjian}
        durationInFrames={UJIAN_DURATION_FRAMES}
        fps={UJIAN_FPS}
        width={1080}
        height={1920}
        defaultProps={{
          pathtraceSamples: 0,
          pathtraceScale: 0.55,
          bounces: 3,
        }}
      />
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
