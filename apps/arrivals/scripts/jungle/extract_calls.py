# /// script
# dependencies = ["numpy", "scipy", "soundfile"]
# ///
"""Cuts isolated animal calls out of a field recording: the loudest stretches above its noise floor.

Run by build.py. On its own, with uv, which installs the packages in this script's header:
  uv run extract_calls.py <in.wav> <out_dir> <prefix> [max_calls] [min_s] [max_s] [hp_hz]
"""
import sys
from pathlib import Path

import numpy as np
import soundfile as sf
from scipy.signal import butter, sosfiltfilt

HOP_S = 0.01
GAP_S = 0.25  # quieter stretches shorter than this don't split a call
ABOVE_FLOOR_DB = 12
PAD_S = 0.08


def active_regions(env_db, floor):
    """(start, end) frames where the envelope is above the floor, merging short gaps."""
    active = env_db > floor + ABOVE_FLOOR_DB
    gap = int(GAP_S / HOP_S)
    regions, start, last = [], None, -(10**9)
    for i, a in enumerate(active):
        if a:
            if start is None or i - last > gap:
                if start is not None:
                    regions.append((start, last + 1))
                start = i
            last = i
    if start is not None:
        regions.append((start, last + 1))
    return regions


def extract_calls(src, out_dir, prefix, max_calls=12, min_s=0.25, max_s=4.0, hp_hz=400):
    """Writes up to `max_calls` calls from `src` as `<prefix>_NN.wav`, loudest first, each peaking at 0.9."""
    x, sr = sf.read(src, dtype="float32")
    y = sosfiltfilt(butter(4, hp_hz, "highpass", fs=sr, output="sos"), x).astype(np.float32)

    hop = int(HOP_S * sr)
    frames = len(y) // hop
    env = np.sqrt(np.mean(y[: frames * hop].reshape(frames, hop) ** 2, axis=1) + 1e-12)
    env_db = 20 * np.log10(env)
    floor = np.percentile(env_db, 20)

    cands = []
    for a, b in active_regions(env_db, floor):
        if (b - a) * HOP_S < min_s:
            continue
        b = min(b, a + int(max_s / HOP_S))
        cands.append((env_db[a:b].max() - floor, a, b))
    cands.sort(reverse=True)

    out_dir = Path(out_dir)
    out_dir.mkdir(parents=True, exist_ok=True)
    pad = int(PAD_S * sr)
    for n, (_, a, b) in enumerate(cands[:max_calls]):
        clip = y[max(0, a * hop - pad) : min(len(y), b * hop + pad)].copy()
        fade = min(int(0.04 * sr), len(clip) // 4)
        ramp = np.linspace(0, 1, fade, dtype=np.float32)
        clip[:fade] *= ramp
        clip[-fade:] *= ramp[::-1]
        clip /= np.abs(clip).max() + 1e-9
        clip *= 0.9
        sf.write(out_dir / f"{prefix}_{n:02d}.wav", clip, sr)
    return min(max_calls, len(cands))


if __name__ == "__main__":
    args = sys.argv[1:]
    numbers = [int(args[3])] if len(args) > 3 else []
    numbers += [float(a) for a in args[4:7]]
    print(extract_calls(args[0], args[1], args[2], *numbers), "calls")
