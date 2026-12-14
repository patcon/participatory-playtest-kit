# /// script
# dependencies = ["numpy", "scipy", "soundfile"]
# ///
"""Builds the jungle sound program's audio files from the source recordings.

Run by build.py, which fetches the recordings first. On its own, with uv, which installs the packages in this script's header:
  uv run build_assets.py <sources_dir> <calls_dir> <out_dir>

<sources_dir> holds the recordings in sources.py, as 48 kHz mono WAV named by their key there.
<calls_dir> holds the single calls cut from them by extract_calls.py. Writes MP3s to <out_dir>
(this package's public/sounds/jungle).
"""
import subprocess
import sys
import tempfile
from pathlib import Path
from typing import NamedTuple

import numpy as np
import soundfile as sf
from scipy.signal import butter, sosfilt

SR = 48000
LOOP_S, XFADE_S = 20.0, 1.5
LAYER_RMS_AT_0_DB, ONE_SHOT_PEAK = 0.1, 0.9
STEREO_DELAY_S = 0.013


class Bed(NamedTuple):
    source: str
    offset_s: float
    highpass_hz: float
    highpass_order: int
    stereo_width: float


class OneShot(NamedTuple):
    source: str
    start_s: float
    end_s: float
    lowpass_hz: float | None
    fade_out_s: float
    hold_s_before_fade: float | None


BEDS = {
    "treecricket": Bed("treecricket", 10, 150, 2, 0),
    "treecricket2": Bed("treecricket2", 3, 150, 2, 0),
    "forest": Bed("soundscape", 40, 150, 2, 0.6),
    "pinecrickets": Bed("pinecrickets", 3, 150, 2, 0.5),
    "fieldcricket": Bed("fieldcricket", 5, 150, 2, 0),
    "katydid": Bed("katydid", 0, 150, 2, 0),
    "insects": Bed("orthoptera", 2, 150, 2, 0.4),
    "cicada": Bed("Cicada", 12, 150, 2, 0),
    "cicada2": Bed("Black_Prince_Cicada_Psaltoda_p", 4, 150, 2, 0),
    "frogs": Bed("Pseudacris_triseriata_chorus", 0, 150, 2, 0.5),
    "treefrogs-rain": Bed("treefrogs_rain", 20, 150, 2, 0.7),
    "rain": Bed("thundercrack", 13.5, 500, 4, 0.7),
}

ONE_SHOTS = {
    "thunder-far": OneShot("thunderroll", 6.1, 16.0, 900, 3.0, None),
    "thunder-clap": OneShot("nosferatu", 3.35, 8.35, None, 0.05, 1.0),
}


def filt(x, hz, kind, order=2):
    return sosfilt(butter(order, hz, kind, fs=SR, output="sos"), x).astype(np.float32)


def encode(x, out, bitrate):
    with tempfile.NamedTemporaryFile(suffix=".wav") as tmp:
        sf.write(tmp.name, x, SR)
        subprocess.run(
            ["ffmpeg", "-nostdin", "-loglevel", "error", "-y", "-i", tmp.name, "-c:a", "libmp3lame", "-b:a", bitrate, str(out)],
            check=True,
        )


def seamless_loop(x):
    n, xf = int(LOOP_S * SR), int(XFADE_S * SR)
    x = np.tile(x, int(np.ceil((n + xf) / len(x))) + 1)[: n + xf]
    loop = x[:n].copy()
    ramp = np.linspace(0, np.pi / 2, xf, dtype=np.float32)
    loop[:xf] = x[:xf] * np.sin(ramp) + x[n : n + xf] * np.cos(ramp)
    return loop


def bed(src_dir, out_dir, name, source, offset, hp_hz, hp_order, width):
    x, _ = sf.read(src_dir / f"{source}.wav", dtype="float32")
    x = filt(x, hp_hz, "highpass", hp_order)
    x = np.roll(x, -int(offset * SR) % len(x))
    loop = seamless_loop(x)
    loop *= LAYER_RMS_AT_0_DB / (np.sqrt(np.mean(loop**2)) + 1e-9)
    if width:
        a = (np.array([-width, width]) + 1) * np.pi / 4
        right = np.roll(loop, int(STEREO_DELAY_S * SR))
        loop = np.stack([loop * np.cos(a[0]), right * np.sin(a[1])], axis=1)
    encode(loop, out_dir / f"{name}.mp3", "96k" if width else "64k")


def one_shot(src_dir, out_dir, name, source, start, end, lp_hz, fade_out, hold):
    x, _ = sf.read(src_dir / f"{source}.wav", dtype="float32")
    x = x[int(start * SR) : int(end * SR)].copy()
    if lp_hz:
        x = filt(x, lp_hz, "lowpass")
    fi, fo = int(0.01 * SR), int(fade_out * SR)
    x[:fi] *= np.linspace(0, 1, fi)
    x[-fo:] *= np.linspace(1, 0, fo)
    if hold is not None:
        k = np.arange(len(x)) / SR
        x *= np.where(k < hold, 1.0, np.cos(np.clip((k - hold) / (k[-1] - hold), 0, 1) * np.pi / 2) ** 2)
    x *= ONE_SHOT_PEAK / (np.abs(x).max() + 1e-9)
    encode(x.astype(np.float32), out_dir / f"{name}.mp3", "96k")


def build_assets(src_dir, calls_dir, out_dir):
    src_dir, calls_dir, out_dir = Path(src_dir), Path(calls_dir), Path(out_dir)
    out_dir.mkdir(parents=True, exist_ok=True)
    for name, spec in BEDS.items():
        bed(src_dir, out_dir, name, *spec)
    for name, spec in ONE_SHOTS.items():
        one_shot(src_dir, out_dir, name, *spec)
    for call in sorted(calls_dir.glob("*.wav")):
        x, _ = sf.read(call, dtype="float32")
        encode(x, out_dir / f"{call.stem.replace('_', '-')}.mp3", "64k")


if __name__ == "__main__":
    build_assets(*sys.argv[1:4])
