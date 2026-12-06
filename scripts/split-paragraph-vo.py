#!/usr/bin/env python3
"""
Split per-paragraph VO files (e.g. "4 - Rusdi (NARATOR).mp3") into the per-block
files that scripts/generate-vo.mjs stitches:

    public/audio/ujian/blocks/<blockId>.mp3
    public/audio/ujian/blocks/<blockId>.words.json   (approximate word timings)

How it works
  1. Each paragraph file is matched to its script blocks via "<blockLabel> (<speaker>).mp3".
  2. ffmpeg `silencedetect` finds the natural pauses inside the paragraph.
  3. Block boundaries are snapped to the silence nearest to where the block should end,
     judged by cumulative text length.
  4. Word timings are spread proportionally by letter count inside each clause;
     clause boundaries (. , ? !) are snapped to detected silences when available.

Usage:
    python3 scripts/split-paragraph-vo.py [--src public/audio/ujian] [--only 4,11e]
Then:
    node scripts/generate-vo.mjs --provider=prerecorded
"""

import argparse
import json
import re
import subprocess
import sys
from pathlib import Path

ROOT = Path.cwd()
SCRIPT_PATH = ROOT / "scripts/script-ujian.json"
PAD_BEFORE = 0.05  # seconds of room kept before the first word of a block
PAD_AFTER = 0.08  # seconds of room kept after the last word of a block
# (noise dB, min silence seconds), tried from strict to lenient until enough cuts exist
SILENCE_PRESETS = [(-35, 0.14), (-32, 0.11), (-28, 0.09), (-25, 0.07)]


def run(cmd):
    return subprocess.run(cmd, capture_output=True, text=True)


def duration(path):
    out = run(
        ["ffprobe", "-v", "error", "-show_entries", "format=duration",
         "-of", "default=noprint_wrappers=1:nokey=1", str(path)]
    ).stdout.strip()
    return float(out)


def detect_silences(path, total, noise_db, min_d):
    res = run(
        ["ffmpeg", "-hide_banner", "-i", str(path), "-af",
         f"silencedetect=noise={noise_db}dB:d={min_d}", "-f", "null", "-"]
    )
    starts = [float(m) for m in re.findall(r"silence_start: (-?[\d.]+)", res.stderr)]
    ends = [float(m) for m in re.findall(r"silence_end: ([\d.]+)", res.stderr)]
    sil = []
    for i, s in enumerate(starts):
        e = ends[i] if i < len(ends) else total
        sil.append((max(0.0, s), min(total, e)))
    return sil


def text_weight(text):
    """Rough 'time cost' of a text: letters plus a little for punctuation pauses."""
    letters = len(re.sub(r"[^A-Za-z0-9]", "", text))
    pauses = len(re.findall(r"[.,?!;:]", text))
    return letters + 2.5 * pauses


def split_clauses(tokens):
    clauses, cur = [], []
    for i, tok in enumerate(tokens):
        cur.append(tok)
        if re.search(r"[.,?!;:…]+[\"')]*$", tok) and i != len(tokens) - 1:
            clauses.append(cur)
            cur = []
    if cur:
        clauses.append(cur)
    return clauses


def snap(expected, candidates, used, window):
    """Nearest unused silence (by midpoint) within +-window of the expected time."""
    best, best_d = None, None
    for idx, (s, e) in enumerate(candidates):
        if idx in used:
            continue
        d = abs((s + e) / 2 - expected)
        if d <= window and (best_d is None or d < best_d):
            best, best_d = idx, d
    return best


def word_timings(tokens, win_start, win_end, silences_in_block):
    """Return [{text,startMs,endMs}] for tokens inside [win_start, win_end] (seconds, block-relative)."""
    clauses = split_clauses(tokens)
    span = max(0.2, win_end - win_start)
    clause_w = [sum(text_weight(t) or 1 for t in c) for c in clauses]
    total_w = sum(clause_w) or 1

    # boundaries between clauses
    bounds = []  # (gap_start, gap_end) per boundary
    used = set()
    cum = 0.0
    for k in range(len(clauses) - 1):
        cum += clause_w[k]
        expected = win_start + (cum / total_w) * span
        idx = snap(expected, silences_in_block, used, window=span * 0.3)
        if idx is not None:
            used.add(idx)
            bounds.append(silences_in_block[idx])
        else:
            bounds.append((expected, expected))
    # keep boundaries monotonic
    for k in range(1, len(bounds)):
        if bounds[k][0] < bounds[k - 1][1]:
            bounds[k] = (bounds[k - 1][1], max(bounds[k - 1][1], bounds[k][1]))

    words = []
    for k, clause in enumerate(clauses):
        c_start = win_start if k == 0 else bounds[k - 1][1]
        c_end = win_end if k == len(clauses) - 1 else bounds[k][0]
        c_end = max(c_end, c_start + 0.12 * len(clause))
        w_weights = [max(2, len(re.sub(r"[^A-Za-z0-9]", "", t))) for t in clause]
        w_total = sum(w_weights)
        cursor = c_start
        for tok, w in zip(clause, w_weights):
            piece = (w / w_total) * (c_end - c_start)
            words.append(
                {"text": tok, "startMs": int(round(cursor * 1000)), "endMs": int(round((cursor + piece) * 1000))}
            )
            cursor += piece
    return words


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--src", default="public/audio/ujian")
    ap.add_argument("--only", default="")
    args = ap.parse_args()

    src_dir = ROOT / args.src
    blocks_dir = src_dir / "blocks"
    blocks_dir.mkdir(parents=True, exist_ok=True)
    only = {s.strip() for s in args.only.split(",") if s.strip()}

    script = json.loads(SCRIPT_PATH.read_text(encoding="utf-8"))
    groups = {}
    for b in script["blocks"]:
        if b["speaker"] == "SFX_BREATH":
            continue
        groups.setdefault((b["blockLabel"], b["speaker"]), []).append(b)

    problems = 0
    for (label, speaker), blocks in groups.items():
        if only and not any(b["id"].startswith(o) or o == label.split(" ")[0] for b in blocks for o in only):
            continue
        src = src_dir / f"{label} ({speaker}).mp3"
        if not src.exists():
            print(f"[WARN] missing file: {src.name}")
            problems += 1
            continue

        total = duration(src)
        n = len(blocks)

        silences = []
        for noise_db, min_d in SILENCE_PRESETS:
            silences = detect_silences(src, total, noise_db, min_d)
            lead = silences[0][1] if silences and silences[0][0] < 0.05 else 0.0
            tail = silences[-1][0] if silences and silences[-1][1] > total - 0.05 else total
            interior = [(s, e) for s, e in silences if s > lead + 0.05 and e < tail - 0.05]
            if len(interior) >= n - 1:
                break

        speech_start = silences[0][1] if silences and silences[0][0] < 0.05 else 0.0
        speech_end = silences[-1][0] if silences and silences[-1][1] > total - 0.05 else total
        interior = [(s, e) for s, e in silences if s > speech_start + 0.05 and e < speech_end - 0.05]
        span = speech_end - speech_start

        # choose cut silences between blocks
        weights = [text_weight(b["ttsText"]) for b in blocks]
        wsum = sum(weights)
        cuts, used, cum = [], set(), 0.0
        for i in range(n - 1):
            cum += weights[i]
            expected = speech_start + (cum / wsum) * span
            idx = snap(expected, interior, used, window=span * 0.35)
            if idx is None:
                print(f"[WARN] {label}: no pause found near block {blocks[i]['id']} boundary, cutting at {expected:.2f}s")
                problems += 1
                cuts.append((expected, expected))
            else:
                used.add(idx)
                cuts.append(interior[idx])
        for k in range(1, len(cuts)):  # enforce order
            if cuts[k][0] < cuts[k - 1][1]:
                print(f"[WARN] {label}: boundaries out of order")
                problems += 1

        for i, b in enumerate(blocks):
            seg_start = speech_start if i == 0 else cuts[i - 1][1]
            seg_end = speech_end if i == n - 1 else cuts[i][0]
            out_start = max(0.0, seg_start - PAD_BEFORE)
            out_end = min(total, seg_end + PAD_AFTER)

            out_mp3 = blocks_dir / f"{b['id']}.mp3"
            r = run(
                ["ffmpeg", "-y", "-hide_banner", "-loglevel", "error", "-i", str(src),
                 "-ss", f"{out_start:.4f}", "-to", f"{out_end:.4f}",
                 "-c:a", "libmp3lame", "-q:a", "2", str(out_mp3)]
            )
            if r.returncode != 0:
                print(f"[ERR] ffmpeg failed for {b['id']}: {r.stderr[:200]}")
                problems += 1
                continue

            # silences that fall inside this block (block-relative), excluding the cut gaps
            inner = []
            for s, e in interior:
                if s >= seg_start + 0.05 and e <= seg_end - 0.05:
                    inner.append((s - out_start, e - out_start))
            win_start = seg_start - out_start
            win_end = seg_end - out_start
            tokens = b["ttsText"].split()
            words = word_timings(tokens, win_start, win_end, inner)
            (blocks_dir / f"{b['id']}.words.json").write_text(
                json.dumps(words, ensure_ascii=False, indent=2), encoding="utf-8"
            )
            print(f"{b['id']:>6}  {duration(out_mp3):5.2f}s  {len(tokens):2d} words  <- {src.name}")

    print(f"\nDone. {problems} warning(s).")
    sys.exit(1 if problems else 0)


if __name__ == "__main__":
    main()
