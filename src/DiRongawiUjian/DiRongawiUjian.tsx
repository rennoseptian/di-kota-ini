import React, { useMemo } from "react";
import { Audio } from "@remotion/media";
import { ThreeCanvas } from "@remotion/three";
import {
  AbsoluteFill,
  interpolate,
  Sequence,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import type { Caption } from "@remotion/captions";
import timelineRaw from "./timelineData.generated.json";
import { SubtitleOverlay } from "./components/SubtitleOverlay";
import { SkyAndPathTracer } from "./lighting/SkyAndPathTracer";
import { TimelineBlock, UjianSceneDirector } from "./scenes/UjianSceneDirector";
import { wordsForBlock } from "./choreography/motion";

export type DiRongawiUjianProps = {
  /** Path-tracing samples per frame (0 = fast WebGL preview; > 0 = Monte Carlo path tracing) */
  pathtraceSamples: number;
  /** Internal resolution scale for WebGLPathTracer */
  pathtraceScale: number;
  /** Bounce count for path tracing */
  bounces: number;
  /** Dev only: force the camera (used by scripts/test-stills.mjs). */
  debugCamera?: { pos: [number, number, number]; target: [number, number, number] };
};

const timeline = timelineRaw as {
  title: string;
  fps: number;
  totalDurationSec: number;
  totalDurationFrames: number;
  audioSrc: string;
  ambientBedSrc: string;
  blocks: TimelineBlock[];
  sfxEvents: {
    id: string;
    file: string;
    volume: number;
    startMs: number;
    startFrame: number;
  }[];
  captions: Caption[];
};

export const UJIAN_FPS = timeline.fps;
export const UJIAN_DURATION_FRAMES = timeline.totalDurationFrames;

const AmbientBedAudio: React.FC<{ activeBlock?: TimelineBlock }> = ({ activeBlock }) => {
  const frame = useCurrentFrame();
  const isSilentDrama =
    activeBlock?.sceneId.startsWith("monolog_") ||
    activeBlock?.sceneId === "punchline_belajar" ||
    activeBlock?.sceneId === "reaction_silent";

  const targetVol = isSilentDrama ? 0.02 : 0.075;
  const fadeOut = interpolate(
    frame,
    [UJIAN_DURATION_FRAMES - 45, UJIAN_DURATION_FRAMES],
    [1, 0],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
  );

  return (
    <Audio
      src={staticFile(timeline.ambientBedSrc)}
      loop
      volume={targetVol * fadeOut}
    />
  );
};

export const DiRongawiUjian: React.FC<DiRongawiUjianProps> = ({
  pathtraceSamples,
  pathtraceScale,
  bounces,
  debugCamera,
}) => {
  const frame = useCurrentFrame();
  const { width, height, fps } = useVideoConfig();

  const activeBlock =
    timeline.blocks.find((b) => frame >= b.startFrame && frame < b.slotEndFrame) ??
    timeline.blocks[timeline.blocks.length - 1];

  const words = useMemo(
    () => wordsForBlock(timeline.captions, activeBlock.startMs, activeBlock.endMs),
    [activeBlock.startMs, activeBlock.endMs],
  );

  const isFlashback =
    activeBlock.sceneId === "monolog_2_cheat" ||
    activeBlock.sceneId === "monolog_2_paksuki";

  const isAlarm =
    activeBlock.sceneId === "exambro_lock" ||
    activeBlock.sceneId === "rusdi_alarm_chicken" ||
    activeBlock.sceneId === "rusdi_alarm2" ||
    activeBlock.sceneId === "pillow_alarm" ||
    activeBlock.sceneId === "outro_rusdi_callback";

  const alarmPulse = isAlarm
    ? 0.5 + 0.5 * Math.sin((frame / fps) * Math.PI * 6)
    : 0;

  const outroFade = interpolate(
    frame,
    [UJIAN_DURATION_FRAMES - 24, UJIAN_DURATION_FRAMES],
    [0, 1],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
  );

  return (
    <AbsoluteFill style={{ backgroundColor: "#0a0b0d" }}>
      {/* Main Voiceover (per-block stitched with exact script pauses) */}
      <Audio src={staticFile(timeline.audioSrc)} />

      {/* Subtle deadpan ambient bed */}
      <AmbientBedAudio activeBlock={activeBlock} />

      {/* Synchronized procedural SFX */}
      {timeline.sfxEvents.map((ev) => (
        <Sequence key={ev.id} from={ev.startFrame} layout="none">
          <Audio src={staticFile(ev.file)} volume={ev.volume} />
        </Sequence>
      ))}

      {/* 3D Path-Traced Scene */}
      <AbsoluteFill
        style={{
          filter: isFlashback ? "grayscale(0.88) contrast(1.08)" : undefined,
        }}
      >
        <ThreeCanvas
          width={width}
          height={height}
          shadows
          gl={{
            antialias: true,
            powerPreference: "high-performance",
            preserveDrawingBuffer: true,
          }}
        >
          <SkyAndPathTracer
            sunElevationDeg={28}
            sunAzimuthDeg={242}
            pathtraceSamples={pathtraceSamples}
            pathtraceScale={pathtraceScale}
            bounces={bounces}
          />
          <UjianSceneDirector block={activeBlock} fps={fps} words={words} debugCamera={debugCamera} />
        </ThreeCanvas>
      </AbsoluteFill>

      {/* Subtle red alarm vignette */}
      {alarmPulse > 0 && (
        <AbsoluteFill
          style={{
            pointerEvents: "none",
            opacity: alarmPulse * 0.28,
            background:
              "radial-gradient(ellipse at center, rgba(220,20,20,0) 45%, rgba(220,20,20,0.85) 100%)",
          }}
        />
      )}

      {/* Subtle cinematic edge vignette */}
      <AbsoluteFill
        style={{
          pointerEvents: "none",
          background:
            "radial-gradient(ellipse at center, rgba(0,0,0,0) 58%, rgba(0,0,0,0.42) 100%)",
        }}
      />

      {/* TikTok/Reels-style reference captions */}
      <SubtitleOverlay captions={timeline.captions} />

      {/* Clean fade to black at very end */}
      {outroFade > 0 && (
        <AbsoluteFill
          style={{
            pointerEvents: "none",
            backgroundColor: "#050506",
            opacity: outroFade,
          }}
        />
      )}
    </AbsoluteFill>
  );
};
