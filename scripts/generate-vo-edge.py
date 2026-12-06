#!/usr/bin/env python3
"""
Generate free Indonesian neural VO draft per block using edge-tts,
capturing WordBoundary timestamps for exact subtitle alignment.
"""

import argparse
import asyncio
import json
import os
import sys
import edge_tts


async def synth_block(block: dict, voice_cfg: dict, out_dir: str, force: bool) -> None:
    bid = block["id"]
    mp3_path = os.path.join(out_dir, f"{bid}.mp3")
    meta_path = os.path.join(out_dir, f"{bid}.words.json")
    if not force and os.path.exists(mp3_path) and os.path.exists(meta_path):
        return

    text = block["ttsText"]
    voice = voice_cfg.get("edgeVoice", "id-ID-ArdiNeural")
    rate = voice_cfg.get("edgeRate", "+0%")
    pitch = voice_cfg.get("edgePitch", "+0Hz")

    communicate = edge_tts.Communicate(text, voice=voice, rate=rate, pitch=pitch, boundary="WordBoundary")
    words = []
    with open(mp3_path, "wb") as f:
        async for chunk in communicate.stream():
            if chunk["type"] == "audio":
                f.write(chunk["data"])
            elif chunk["type"] == "WordBoundary":
                start_ms = round(chunk["offset"] / 10_000.0)
                dur_ms = round(chunk["duration"] / 10_000.0)
                words.append({
                    "text": chunk["text"],
                    "startMs": start_ms,
                    "endMs": start_ms + max(60, dur_ms),
                })

    with open(meta_path, "w", encoding="utf-8") as mf:
        json.dump(words, mf, ensure_ascii=False, indent=2)
    print(f"[edge-tts] generated {bid} ({len(words)} words)")


async def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--script", default="scripts/script-ujian.json")
    parser.add_argument("--out", default="public/audio/ujian/blocks")
    parser.add_argument("--only", default="")
    parser.add_argument("--force", action="store_true")
    args = parser.parse_args()

    os.makedirs(args.out, exist_ok=True)
    with open(args.script, "r", encoding="utf-8") as f:
        data = json.load(f)

    only_set = {x.strip() for x in args.only.split(",") if x.strip()} if args.only else None
    voice_settings = data["voiceSettings"]

    for block in data["blocks"]:
        if block["speaker"] == "SFX_BREATH":
            continue
        if only_set and block["id"] not in only_set:
            continue
        cfg = voice_settings[block["speaker"]]
        await synth_block(block, cfg, args.out, args.force)


if __name__ == "__main__":
    asyncio.run(main())
