#!/usr/bin/env node
/**
 * Unified per-block VO generator & stitcher for "Di Rongawi: Ujian".
 *
 * - If ELEVENLABS_API_KEY is set, calls ElevenLabs `eleven_multilingual_v2`
 *   (`/v1/text-to-speech/:voiceId/with-timestamps`) per block with the exact
 *   Voice Settings in `scripts/script-ujian.json`.
 * - Otherwise, falls back to Edge TTS (`scripts/generate-vo-edge.py`) for a
 *   free Indonesian neural VO draft so the Remotion composition works out of the box.
 * - Stitches all blocks + exact pauses + 11d breath SFX into
 *   `public/audio/ujian/vo_ujian_full.mp3` and emits
 *   `src/DiRongawiUjian/timelineData.generated.json`.
 *
 * Usage:
 *   node scripts/generate-vo.mjs [--force] [--only=11c,11f] [--provider=elevenlabs|edge|prerecorded]
 *
 *   --provider=prerecorded  skips TTS: uses the existing blocks/*.mp3 + *.words.json
 *   (made by scripts/split-paragraph-vo.py from your own per-paragraph VO files) and only stitches.
 */

import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const SCRIPT_PATH = path.join(ROOT, "scripts/script-ujian.json");
const BLOCKS_DIR = path.join(ROOT, "public/audio/ujian/blocks");
const SFX_DIR = path.join(ROOT, "public/audio/ujian/sfx");
const FULL_VO_PATH = path.join(ROOT, "public/audio/ujian/vo_ujian_full.mp3");
const TIMELINE_OUT = path.join(ROOT, "src/DiRongawiUjian/timelineData.generated.json");

const args = process.argv.slice(2);
const force = args.includes("--force");
const onlyArg = args.find((a) => a.startsWith("--only="))?.slice(7) ?? "";
const providerArg = args.find((a) => a.startsWith("--provider="))?.slice(11) ?? "";

const elevenKey = process.env.ELEVENLABS_API_KEY?.trim() || "";
const provider = providerArg || (elevenKey ? "elevenlabs" : "edge");

const DEFAULT_ELEVEN_VOICES = {
  NARATOR: process.env.ELEVENLABS_NARATOR_VOICE_ID || "pNInz6obpgDQGcFmaJgB",
  AMBATU: process.env.ELEVENLABS_AMBATU_VOICE_ID || "ErXwobaYiN019PkySvjV",
};

function probeDurationSec(filePath) {
  const out = execFileSync(
    "ffprobe",
    [
      "-v",
      "error",
      "-show_entries",
      "format=duration",
      "-of",
      "default=noprint_wrappers=1:nokey=1",
      filePath,
    ],
    { encoding: "utf8" },
  ).trim();
  return parseFloat(out);
}

function alignDisplayWords(subtitleText, ttsWords, durationMs) {
  const displayTokens = subtitleText.trim().split(/\s+/).filter(Boolean);
  if (displayTokens.length === 0) return [];

  // Map phonetic TTS tokens back to display tokens by proportional timing or index
  // Special case: "A I" (2 tokens) -> "AI" (1 token); "HP-nya" (1) vs "Ponselnya" (1)
  if (ttsWords && ttsWords.length === displayTokens.length) {
    return displayTokens.map((tok, i) => ({
      text: (i === 0 ? "" : " ") + tok,
      startMs: ttsWords[i].startMs,
      endMs: Math.max(ttsWords[i].startMs + 80, ttsWords[i].endMs),
    }));
  }

  // Fallback or mismatched token count (e.g. "A I" -> "AI"): distribute over TTS speech window
  const speechStart = ttsWords && ttsWords.length > 0 ? ttsWords[0].startMs : 40;
  const speechEnd =
    ttsWords && ttsWords.length > 0
      ? ttsWords[ttsWords.length - 1].endMs
      : Math.max(200, durationMs - 40);
  const span = Math.max(120, speechEnd - speechStart);

  const weights = displayTokens.map((t) => Math.max(2, t.replace(/[^a-zA-Z0-9]/g, "").length));
  const totalW = weights.reduce((a, b) => a + b, 0);
  let cursor = speechStart;
  return displayTokens.map((tok, i) => {
    const w = weights[i];
    const slice = (w / totalW) * span;
    const startMs = Math.round(cursor);
    const endMs = Math.round(cursor + slice);
    cursor += slice;
    return {
      text: (i === 0 ? "" : " ") + tok,
      startMs,
      endMs: Math.max(startMs + 80, endMs),
    };
  });
}

function charsAlignmentToWords(alignment, ttsText) {
  if (!alignment?.characters || !alignment?.character_start_times_seconds) {
    return null;
  }
  const chars = alignment.characters;
  const starts = alignment.character_start_times_seconds;
  const ends = alignment.character_end_times_seconds;
  const words = [];
  let cur = "";
  let wStart = null;
  let wEnd = null;
  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i];
    if (/\s/.test(ch)) {
      if (cur) {
        words.push({ text: cur, startMs: Math.round(wStart * 1000), endMs: Math.round(wEnd * 1000) });
        cur = "";
        wStart = null;
      }
    } else {
      if (wStart === null) wStart = starts[i];
      wEnd = ends[i];
      cur += ch;
    }
  }
  if (cur) {
    words.push({ text: cur, startMs: Math.round(wStart * 1000), endMs: Math.round(wEnd * 1000) });
  }
  return words.length > 0 ? words : null;
}

async function generateElevenLabsBlock(block, cfg) {
  const mp3Path = path.join(BLOCKS_DIR, `${block.id}.mp3`);
  const metaPath = path.join(BLOCKS_DIR, `${block.id}.words.json`);
  if (!force && fs.existsSync(mp3Path) && fs.existsSync(metaPath)) return;

  const voiceId = DEFAULT_ELEVEN_VOICES[block.speaker];
  const url = `https://api.elevenlabs.io/v1/text-to-speech/${voiceId}/with-timestamps`;
  const resp = await fetch(url, {
    method: "POST",
    headers: {
      "xi-api-key": elevenKey,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      text: block.ttsText,
      model_id: cfg.model_id,
      voice_settings: {
        stability: cfg.stability,
        similarity_boost: cfg.similarity_boost,
        style: cfg.style,
        use_speaker_boost: cfg.use_speaker_boost,
        speed: cfg.speed,
      },
    }),
  });

  if (!resp.ok) {
    const errText = await resp.text();
    throw new Error(`ElevenLabs error for ${block.id} (${resp.status}): ${errText}`);
  }
  const json = await resp.json();
  const audioBuf = Buffer.from(json.audio_base64, "base64");
  fs.writeFileSync(mp3Path, audioBuf);
  const words = charsAlignmentToWords(json.alignment, block.ttsText) || [];
  fs.writeFileSync(metaPath, JSON.stringify(words, null, 2));
  console.log(`[elevenlabs] generated ${block.id} (${words.length} words)`);
}

function findPythonWithEdgeTts() {
  const candidates = [
    process.env.EDGE_TTS_PYTHON,
    "/home/renno/.gemini/antigravity/brain/9529a621-a26f-4121-8013-309796a5aa1b/scratch/tts_venv/bin/python3",
    "python3",
  ].filter(Boolean);
  for (const py of candidates) {
    try {
      execFileSync(py, ["-c", "import edge_tts"], { stdio: "ignore" });
      return py;
    } catch {}
  }
  throw new Error("edge_tts Python package not found. Install edge-tts or set ELEVENLABS_API_KEY.");
}

async function main() {
  fs.mkdirSync(BLOCKS_DIR, { recursive: true });
  const script = JSON.parse(fs.readFileSync(SCRIPT_PATH, "utf8"));
  const onlySet = onlyArg ? new Set(onlyArg.split(",").map((s) => s.trim()).filter(Boolean)) : null;

  // 1. Ensure SFX exist
  execFileSync("python3", [path.join(ROOT, "scripts/generate-sfx.py")], { stdio: "inherit" });

  // 2. Generate speech blocks
  if (provider === "elevenlabs") {
    if (!elevenKey) throw new Error("ELEVENLABS_API_KEY is required for --provider=elevenlabs");
    for (const block of script.blocks) {
      if (block.speaker === "SFX_BREATH") continue;
      if (onlySet && !onlySet.has(block.id)) continue;
      await generateElevenLabsBlock(block, script.voiceSettings[block.speaker]);
    }
  } else if (provider !== "prerecorded") {
    const py = findPythonWithEdgeTts();
    const pyArgs = [path.join(ROOT, "scripts/generate-vo-edge.py"), "--script", SCRIPT_PATH, "--out", BLOCKS_DIR];
    if (onlyArg) pyArgs.push("--only", onlyArg);
    if (force) pyArgs.push("--force");
    execFileSync(py, pyArgs, { stdio: "inherit" });
  }

  // 3. Stitch blocks with exact pauses using ffmpeg concat filter
  const leadInSec = script.leadInSec ?? 0.6;
  const tailSec = script.tailSec ?? 1.2;
  const fps = script.fps ?? 30;

  const segments = [];
  let cursorMs = Math.round(leadInSec * 1000);
  const timelineBlocks = [];
  const allCaptions = [];
  const sfxEvents = [];

  // Each effect is anchored to the spoken word it belongs to (`anchor`), plus a small offset.
  // Without a match it falls back to `offsetMs` from the start of the block.
  const sfxMap = {
    alarm_intro: { file: "audio/ujian/sfx/custom/alarm_loud.wav", volume: 0.5, offsetMs: 0, anchor: "alarm" },
    alarm_loud: { file: "audio/ujian/sfx/custom/alarm_loud.wav", volume: 0.7, offsetMs: 0, anchor: "alarm" },
    alarm_short: { file: "audio/ujian/sfx/custom/alarm_short.wav", volume: 0.7, offsetMs: 0, anchor: "alarm" },
    muffled_alarm: { file: "audio/ujian/sfx/custom/alarm_muffled.wav", volume: 0.8, offsetMs: 0, anchor: "meredam" },
    tap_screen: { file: "audio/ujian/sfx/tap.wav", volume: 0.7, offsetMs: 120, anchor: "membukanya" },
    camera_shutter: { file: "audio/ujian/sfx/shutter.wav", volume: 0.7, offsetMs: 100, anchor: "foto" },
    basketball_bounce: { file: "audio/ujian/sfx/basketball.wav", volume: 0.65, offsetMs: 0, anchor: "memantulkan" },
    alarm_outro: { file: "audio/ujian/sfx/custom/alarm_short.wav", volume: 0.6, offsetMs: 0, anchor: "alarm" },
  };

  // Build normalized 44.1kHz stereo WAV parts so concatenation has zero drift
  const tmpDir = path.join(ROOT, ".tmp_vo_stitch");
  fs.rmSync(tmpDir, { recursive: true, force: true });
  fs.mkdirSync(tmpDir, { recursive: true });

  const listFile = path.join(tmpDir, "concat.txt");
  const concatLines = [];

  const makeSilence = (sec, name) => {
    const p = path.join(tmpDir, `${name}.wav`);
    execFileSync(
      "ffmpeg",
      ["-y", "-f", "lavfi", "-i", "anullsrc=r=44100:cl=stereo", "-t", sec.toFixed(4), "-c:a", "pcm_s16le", p],
      { stdio: "ignore" },
    );
    return p;
  };

  const leadSil = makeSilence(leadInSec, "000_leadin");
  concatLines.push(`file '${leadSil}'`);

  for (let i = 0; i < script.blocks.length; i++) {
    const block = script.blocks[i];
    const srcAudio =
      block.speaker === "SFX_BREATH"
        ? path.join(SFX_DIR, "custom/huss.wav")
        : path.join(BLOCKS_DIR, `${block.id}.mp3`);

    const normWav = path.join(tmpDir, `${String(i + 1).padStart(3, "0")}_${block.id}.wav`);
    execFileSync(
      "ffmpeg",
      ["-y", "-i", srcAudio, "-ar", "44100", "-ac", "2", "-c:a", "pcm_s16le", normWav],
      { stdio: "ignore" },
    );

    const durSec = probeDurationSec(normWav);
    const durMs = Math.round(durSec * 1000);
    const startMs = cursorMs;
    const endMs = startMs + durMs;
    const pauseSec = i === script.blocks.length - 1 ? tailSec : block.pauseAfterSec;
    const pauseMs = Math.round(pauseSec * 1000);

    concatLines.push(`file '${normWav}'`);
    if (pauseSec > 0) {
      const sil = makeSilence(pauseSec, `${String(i + 1).padStart(3, "0")}_${block.id}_pause`);
      concatLines.push(`file '${sil}'`);
    }

    let words = [];
    if (block.speaker !== "SFX_BREATH" && block.subtitleText) {
      const metaPath = path.join(BLOCKS_DIR, `${block.id}.words.json`);
      const rawWords = fs.existsSync(metaPath) ? JSON.parse(fs.readFileSync(metaPath, "utf8")) : [];
      const aligned = alignDisplayWords(block.subtitleText, rawWords, durMs);
      words = aligned.map((w) => ({
        text: w.text,
        startMs: startMs + w.startMs,
        endMs: startMs + w.endMs,
        timestampMs: Math.round(startMs + (w.startMs + w.endMs) / 2),
        confidence: null,
      }));
      allCaptions.push(...words);
    }

    if (block.sfx && sfxMap[block.sfx]) {
      const sfxSpec = sfxMap[block.sfx];
      const normWord = (x) => x.toLowerCase().replace(/[^a-z0-9]/g, "");
      const hit = sfxSpec.anchor
        ? words.find((w) => normWord(w.text).startsWith(sfxSpec.anchor))
        : undefined;
      const sfxStartMs = hit ? hit.startMs + sfxSpec.offsetMs : startMs + sfxSpec.offsetMs;
      sfxEvents.push({
        id: `${block.id}_${block.sfx}`,
        file: sfxSpec.file,
        volume: sfxSpec.volume,
        startMs: sfxStartMs,
        startFrame: Math.round((sfxStartMs / 1000) * fps),
      });
    }

    timelineBlocks.push({
      id: block.id,
      blockLabel: block.blockLabel,
      speaker: block.speaker,
      sceneId: block.sceneId,
      subtitleText: block.subtitleText,
      startMs,
      endMs,
      slotEndMs: endMs + pauseMs,
      startFrame: Math.round((startMs / 1000) * fps),
      endFrame: Math.round((endMs / 1000) * fps),
      slotEndFrame: Math.round(((endMs + pauseMs) / 1000) * fps),
    });

    cursorMs = endMs + pauseMs;
    segments.push({ id: block.id, durSec, pauseSec });
  }

  fs.writeFileSync(listFile, concatLines.join("\n"));
  execFileSync(
    "ffmpeg",
    ["-y", "-f", "concat", "-safe", "0", "-i", listFile, "-c:a", "libmp3lame", "-b:a", "192k", FULL_VO_PATH],
    { stdio: "ignore" },
  );
  fs.rmSync(tmpDir, { recursive: true, force: true });

  const totalSec = probeDurationSec(FULL_VO_PATH);
  const totalFrames = Math.ceil(totalSec * fps);

  fs.mkdirSync(path.dirname(TIMELINE_OUT), { recursive: true });
  fs.writeFileSync(
    TIMELINE_OUT,
    JSON.stringify(
      {
        title: script.title,
        provider,
        fps,
        totalDurationSec: Number(totalSec.toFixed(3)),
        totalDurationFrames: totalFrames,
        audioSrc: "audio/ujian/vo_ujian_full.mp3",
        ambientBedSrc: "audio/ujian/sfx/ambient_bed.wav",
        blocks: timelineBlocks,
        sfxEvents,
        captions: allCaptions,
      },
      null,
      2,
    ),
  );

  console.log(
    `[vo] Stitched ${timelineBlocks.length} blocks via ${provider} -> ${FULL_VO_PATH} (${totalSec.toFixed(2)}s, ${totalFrames} frames)`,
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
