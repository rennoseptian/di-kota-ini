#!/usr/bin/env python3
"""
Procedural deterministic SFX synthesizer for "Di Rongawi: Ujian".
Uses numpy + standard library wave so it runs anywhere with zero extra packages.
"""

import os
import wave
import numpy as np

SR = 44100


def write_wav(path: str, samples: np.ndarray) -> None:
    os.makedirs(os.path.dirname(path), exist_ok=True)
    clipped = np.clip(samples, -0.98, 0.98)
    pcm = (clipped * 32767.0).astype(np.int16)
    with wave.open(path, "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(SR)
        wf.writeframes(pcm.tobytes())


def simple_lowpass(x: np.ndarray, cutoff_hz: float) -> np.ndarray:
    rc = 1.0 / (2.0 * np.pi * cutoff_hz)
    dt = 1.0 / SR
    alpha = dt / (rc + dt)
    y = np.empty_like(x)
    acc = 0.0
    for i in range(len(x)):
        acc += alpha * (x[i] - acc)
        y[i] = acc
    return y


def simple_bandpass(x: np.ndarray, low_hz: float, high_hz: float) -> np.ndarray:
    lp = simple_lowpass(x, high_hz)
    hp_sub = simple_lowpass(lp, low_hz)
    return lp - hp_sub


def make_breath(out_path: str) -> None:
    rng = np.random.default_rng(42)
    dur = 1.45
    n = int(SR * dur)
    out = np.zeros(n, dtype=np.float64)
    # 3 distinct "hass / huss" exhales
    hits = [0.04, 0.50, 0.96]
    for idx, t0 in enumerate(hits):
        burst_dur = 0.30 if idx < 2 else 0.36
        bn = int(SR * burst_dur)
        t = np.linspace(0, burst_dur, bn, endpoint=False)
        noise = rng.normal(0.0, 1.0, bn)
        # Breath formant (aspirated "h" + chesty resonance)
        formant1 = simple_bandpass(noise, 650.0, 2200.0)
        formant2 = simple_bandpass(noise, 2600.0, 4800.0) * 0.45
        env = np.sin(np.pi * np.clip(t / 0.08, 0, 0.5)) * np.exp(-6.5 * t)
        # Slight glottal vocal-fry pulse at start
        fry = 0.12 * np.sin(2 * np.pi * 115.0 * t) * np.exp(-14.0 * t)
        burst = ((formant1 + formant2) * 1.8 + fry) * env
        start = int(t0 * SR)
        end = min(n, start + bn)
        out[start:end] += burst[: end - start]
    out /= max(1e-6, np.max(np.abs(out))) * 1.45
    write_wav(out_path, out)


def make_alarm(out_path: str, duration: float = 1.8, muffled: bool = False) -> None:
    n = int(SR * duration)
    t = np.linspace(0, duration, n, endpoint=False)
    # Dual-tone phone lockdown siren (rapid alternating square-ish pulses)
    pulse_rate = 4.5
    phase = (t * pulse_rate) % 1.0
    freq = np.where(phase < 0.5, 1480.0, 1975.0)
    gate = np.where((t * 9.0) % 1.0 < 0.78, 1.0, 0.15)
    phase_acc = np.cumsum(2.0 * np.pi * freq / SR)
    tone = np.tanh(2.2 * np.sin(phase_acc)) * 0.65 + 0.35 * np.sin(phase_acc * 2.0)
    env = np.minimum(1.0, t / 0.03) * np.minimum(1.0, (duration - t) / 0.08)
    sig = tone * gate * env * 0.42
    if muffled:
        sig = simple_lowpass(sig, 420.0) * 0.55
    write_wav(out_path, sig)


def make_basketball(out_path: str) -> None:
    rng = np.random.default_rng(7)
    dur = 1.65
    n = int(SR * dur)
    out = np.zeros(n, dtype=np.float64)
    for t0 in [0.05, 0.52, 0.99]:
        bn = int(SR * 0.35)
        t = np.linspace(0, 0.35, bn, endpoint=False)
        freq = 72.0 + 95.0 * np.exp(-38.0 * t)
        phase = np.cumsum(2.0 * np.pi * freq / SR)
        thump = np.sin(phase) * np.exp(-16.0 * t)
        slap = simple_bandpass(rng.normal(0, 1, bn), 400.0, 2400.0) * np.exp(-55.0 * t) * 0.5
        hit = (thump * 0.85 + slap) * 0.75
        s = int(t0 * SR)
        e = min(n, s + bn)
        out[s:e] += hit[: e - s]
    write_wav(out_path, out)


def make_tap(out_path: str) -> None:
    dur = 0.08
    n = int(SR * dur)
    t = np.linspace(0, dur, n, endpoint=False)
    sig = np.sin(2 * np.pi * (1200.0 * np.exp(-60 * t) + 320.0) * t) * np.exp(-90.0 * t) * 0.5
    write_wav(out_path, sig)


def make_shutter(out_path: str) -> None:
    rng = np.random.default_rng(11)
    dur = 0.18
    n = int(SR * dur)
    t = np.linspace(0, dur, n, endpoint=False)
    c1 = simple_bandpass(rng.normal(0, 1, n), 1200, 6000) * np.exp(-95 * t)
    t2 = np.maximum(0.0, t - 0.055)
    c2 = simple_bandpass(rng.normal(0, 1, n), 900, 4500) * np.where(t >= 0.055, np.exp(-85 * t2), 0.0)
    write_wav(out_path, (c1 + c2 * 0.8) * 0.65)


def make_ambient_bed(out_path: str) -> None:
    # Seamless 12-second deadpan minimalist marimba/pad loop (C minor / neutral deadpan)
    dur = 12.0
    n = int(SR * dur)
    t = np.linspace(0, dur, n, endpoint=False)
    # Soft warm drone
    drone = (
        0.10 * np.sin(2 * np.pi * 130.81 * t)
        + 0.06 * np.sin(2 * np.pi * 196.00 * t)
        + 0.04 * np.sin(2 * np.pi * 261.63 * t)
    )
    # Sparse deadpan plucks every 1.5s
    notes = [261.63, 311.13, 293.66, 261.63, 233.08, 261.63, 311.13, 392.00]
    plucks = np.zeros(n, dtype=np.float64)
    for i, freq in enumerate(notes):
        t0 = i * 1.5
        s = int(t0 * SR)
        pn = int(1.4 * SR)
        pt = np.linspace(0, 1.4, pn, endpoint=False)
        env = np.minimum(1.0, pt / 0.008) * np.exp(-3.2 * pt)
        tone = (np.sin(2 * np.pi * freq * pt) + 0.25 * np.sin(2 * np.pi * freq * 2.0 * pt)) * env * 0.16
        e = min(n, s + pn)
        plucks[s:e] += tone[: e - s]
    bed = simple_lowpass(drone + plucks, 1400.0) * 0.55
    write_wav(out_path, bed)


if __name__ == "__main__":
    base = "public/audio/ujian/sfx"
    make_breath(os.path.join(base, "breath.wav"))
    make_alarm(os.path.join(base, "alarm_loud.wav"), duration=1.6, muffled=False)
    make_alarm(os.path.join(base, "alarm_short.wav"), duration=0.85, muffled=False)
    make_alarm(os.path.join(base, "muffled_alarm.wav"), duration=1.5, muffled=True)
    make_basketball(os.path.join(base, "basketball.wav"))
    make_tap(os.path.join(base, "tap.wav"))
    make_shutter(os.path.join(base, "shutter.wav"))
    make_ambient_bed(os.path.join(base, "ambient_bed.wav"))
    print("Generated all procedural SFX in", base)
