import React, { useMemo } from "react";
import {
  AbsoluteFill,
  Audio,
  Easing,
  interpolate,
  random,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";

/* -------------------------------------------------------------------------- */
/*  1. KONFIGURASI                                                            */
/* -------------------------------------------------------------------------- */

export const BABAK1_FPS = 30;
export const BABAK1_AUDIO_SECONDS = 18;
/** 18 detik x 30 FPS = 540 frame. Dipakai oleh Root.tsx. */
export const BABAK1_DURATION_FRAMES = BABAK1_AUDIO_SECONDS * BABAK1_FPS;

const AUDIO_SRC = staticFile("audio/vo_babak1.mp3");

/** Jeda hening sebelum kalimat pertama dan setelah kalimat terakhir. */
const LEAD_IN_SECONDS = 0.4;
const TAIL_SECONDS = 0.6;

/** Durasi fade teks (frame). */
const FADE_IN_FRAMES = 8;
const FADE_OUT_FRAMES = 10;

/* -------------------------------------------------------------------------- */
/*  2. DATA NASKAH                                                            */
/* -------------------------------------------------------------------------- */

type Accent = "siren";

type Cue = {
  text: string;
  /**
   * Bobot jeda SETELAH kalimat, dalam satuan "setara karakter".
   * Makin besar, makin panjang diam sebelum kalimat berikutnya.
   */
  pause: number;
  accent?: Accent;
};

/**
 * Naskah Babak 1 (paragraf pembuka). Dipecah per napas narator.
 * Kalau audio hasil generate berbeda tempo, cukup ubah `pause`
 * atau teksnya. Tidak ada angka frame yang perlu dihitung manual.
 */
const CUES: Cue[] = [
  { text: "Di kota ini, kami tidak pernah bertanya.", pause: 10 },
  {
    text: "Kenapa sirene berbunyi, setiap jam enam sore.",
    pause: 14,
    accent: "siren",
  },
  { text: "Kami hanya masuk ke rumah.", pause: 8 },
  { text: "Menutup tirai.", pause: 6 },
  { text: "Mematikan televisi.", pause: 10 },
  { text: "Dan menunggu.", pause: 6 },
  { text: "Sampai sirene itu berhenti.", pause: 0, accent: "siren" },
];

/* -------------------------------------------------------------------------- */
/*  3. KALKULASI TIMELINE ADAPTIF                                             */
/* -------------------------------------------------------------------------- */

type TimedCue = Cue & {
  /** Frame mulai teks muncul. */
  from: number;
  /** Frame teks selesai menghilang (eksklusif). */
  until: number;
};

/**
 * Membagi jendela suara (total durasi dikurangi lead-in dan tail) ke setiap
 * kalimat secara proporsional: bobot = jumlah karakter + bobot jeda.
 * Kalimat panjang mendapat waktu lebih lama, dan kalimat sebelum jeda
 * dramatis memberi ruang diam yang lebih panjang.
 *
 * Teks tampil selama kalimat diucapkan + 60% jeda sesudahnya, sisa 40%
 * jeda dibiarkan kosong agar layar "bernapas" bersama narator.
 */
export const buildTimeline = (
  cues: Cue[],
  totalFrames: number,
  fps: number,
): TimedCue[] => {
  const leadIn = Math.round(LEAD_IN_SECONDS * fps);
  const tail = Math.round(TAIL_SECONDS * fps);
  const usable = Math.max(1, totalFrames - leadIn - tail);

  const totalWeight = cues.reduce((sum, c) => sum + c.text.length + c.pause, 0);

  let cursor = leadIn;
  return cues.map((cue, i) => {
    const weight = cue.text.length + cue.pause;
    const slot = (weight / totalWeight) * usable;
    const speechFrames = (cue.text.length / weight) * slot;
    const pauseFrames = slot - speechFrames;

    const from = Math.round(cursor);
    const isLast = i === cues.length - 1;
    const until = isLast
      ? totalFrames
      : Math.round(cursor + speechFrames + pauseFrames * 0.6);

    cursor += slot;
    return { ...cue, from, until };
  });
};

/* -------------------------------------------------------------------------- */
/*  4. LAYER VISUAL (statis, murah untuk di-render)                           */
/* -------------------------------------------------------------------------- */

const Vignette: React.FC = () => (
  <AbsoluteFill
    style={{
      background:
        "radial-gradient(ellipse at center, rgba(0,0,0,0) 35%, rgba(0,0,0,0.92) 100%)",
    }}
  />
);

const Scanlines: React.FC = () => (
  <AbsoluteFill
    style={{
      opacity: 0.07,
      background:
        "repeating-linear-gradient(0deg, #fff 0px, #fff 1px, transparent 1px, transparent 4px)",
    }}
  />
);

/** Cahaya merah redup yang berdenyut pelan, menyiratkan sirene jauh. */
const SirenGlow: React.FC<{ frame: number; fps: number; envelope: number }> = ({
  frame,
  fps,
  envelope,
}) => {
  const pulse = 0.5 + 0.5 * Math.sin((frame / fps) * Math.PI * 2 * 0.7);
  return (
    <AbsoluteFill
      style={{
        opacity: envelope * (0.1 + 0.16 * pulse),
        background:
          "radial-gradient(ellipse at 50% 90%, #8a0b0b 0%, rgba(138,11,11,0) 65%)",
      }}
    />
  );
};

/* -------------------------------------------------------------------------- */
/*  5. TEKS                                                                   */
/* -------------------------------------------------------------------------- */

const CueText: React.FC<{ cue: TimedCue; frame: number }> = ({
  cue,
  frame,
}) => {
  const { from, until, text } = cue;

  const opacity = interpolate(
    frame,
    [from, from + FADE_IN_FRAMES, until - FADE_OUT_FRAMES, until],
    [0, 1, 1, 0],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
  );

  // Melayang sangat pelan ke atas selama teks tampil.
  const translateY = interpolate(frame, [from, until], [18, -18], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.quad),
  });

  // Letter-spacing merapat perlahan, memberi kesan "menekan".
  const letterSpacing = interpolate(frame, [from, until], [3, 0.5], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  // Kedip analog: deterministik per frame (aman untuk render paralel).
  const flicker = random(`flicker-${frame}`) > 0.96 ? 0.55 : 1;

  return (
    <div
      style={{
        opacity: opacity * flicker,
        transform: `translateY(${translateY}px)`,
        letterSpacing,
        maxWidth: 860,
        padding: "0 60px",
        textAlign: "center",
        fontFamily: '"Courier New", Courier, monospace',
        fontSize: 68,
        lineHeight: 1.4,
        color: "#d9d4c7",
        textShadow: "0 0 14px rgba(217,212,199,0.25)",
      }}
    >
      {text}
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/*  6. KOMPOSISI                                                              */
/* -------------------------------------------------------------------------- */

export const Babak1: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();

  const timeline = useMemo(
    () => buildTimeline(CUES, durationInFrames, fps),
    [durationInFrames, fps],
  );

  // Hanya kalimat yang sedang aktif yang di-render.
  const active = timeline.find((c) => frame >= c.from && frame < c.until);

  const sirenEnvelope =
    active?.accent === "siren"
      ? interpolate(
          frame,
          [
            active.from,
            active.from + FADE_IN_FRAMES * 2,
            active.until - FADE_OUT_FRAMES,
            active.until,
          ],
          [0, 1, 1, 0],
          { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
        )
      : 0;

  return (
    <AbsoluteFill style={{ backgroundColor: "#050505" }}>
      <Audio src={AUDIO_SRC} />

      {sirenEnvelope > 0 && (
        <SirenGlow frame={frame} fps={fps} envelope={sirenEnvelope} />
      )}

      <AbsoluteFill style={{ justifyContent: "center", alignItems: "center" }}>
        {active && <CueText cue={active} frame={frame} />}
      </AbsoluteFill>

      <Scanlines />
      <Vignette />
    </AbsoluteFill>
  );
};
