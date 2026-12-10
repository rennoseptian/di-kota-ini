import React, { useMemo } from "react";
import { loadFont } from "@remotion/google-fonts/Montserrat";
import { Caption, createTikTokStyleCaptions } from "@remotion/captions";
import {
  AbsoluteFill,
  Easing,
  interpolate,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";

const { fontFamily } = loadFont("normal", {
  weights: ["800"],
  subsets: ["latin"],
});

type SubtitleOverlayProps = {
  captions: Caption[];
};

export const SubtitleOverlay: React.FC<SubtitleOverlayProps> = ({ captions }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const nowMs = (frame / fps) * 1000;

  const { pages } = useMemo(
    () =>
      createTikTokStyleCaptions({
        // Each word must start with a space, otherwise tokens glue together ("jam.Alarm").
        captions: captions.map((c) => ({
          ...c,
          text: c.text.startsWith(" ") ? c.text : ` ${c.text}`,
        })),
        combineTokensWithinMilliseconds: 900,
        breakOnSilenceAfterMilliseconds: 420,
      }),
    [captions],
  );

  // A page ends shortly after its last word is spoken, not when the next word starts, so subtitles
  // never linger over silent scenes (e.g. the paper-folding insert).
  const activePage = pages.find((p) => {
    const lastTokenEnd = p.tokens.length ? p.tokens[p.tokens.length - 1].toMs : p.startMs + p.durationMs;
    const end = Math.min(p.startMs + p.durationMs, lastTokenEnd + 380);
    return nowMs >= p.startMs && nowMs <= end;
  });

  if (!activePage) return null;

  const pageAgeMs = nowMs - activePage.startMs;
  const popScale = interpolate(pageAgeMs, [0, 90], [0.9, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.back(1.4)),
  });

  return (
    <AbsoluteFill
      style={{
        pointerEvents: "none",
        justifyContent: "flex-end",
        alignItems: "center",
        paddingBottom: 430,
        paddingLeft: 80,
        paddingRight: 80,
      }}
    >
      <div
        style={{
          fontFamily,
          fontWeight: 800,
          fontSize: 48,
          lineHeight: 1.24,
          textAlign: "center",
          color: "#ffffff",
          WebkitTextStroke: "9px #0b0b0d",
          paintOrder: "stroke fill",
          textShadow: "0 4px 14px rgba(0,0,0,0.65)",
          scale: popScale,
          maxWidth: 920,
        }}
      >
        {activePage.tokens.map((tok, i) => {
          const spoken = nowMs >= tok.fromMs;
          return (
            <span
              key={`${activePage.startMs}-${i}`}
              style={{
                color: spoken ? "#ffffff" : "#d8d8df",
              }}
            >
              {tok.text}
            </span>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};
