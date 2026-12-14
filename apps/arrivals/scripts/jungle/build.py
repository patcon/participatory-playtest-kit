# /// script
# dependencies = ["numpy", "scipy", "soundfile"]
# ///
"""Builds public/sounds/jungle from scratch: fetches the recordings in sources.py from Wikimedia
Commons, converts them, cuts the calls, and makes the MP3s the app plays.

Run with uv, which installs the packages in this script's header (from the repo root):
  uv run apps/arrivals/scripts/jungle/build.py [--downloads DIR] [--work DIR]

Commons rate-limits downloads, so any recording it won't hand over is listed with its page: download
it by hand into --downloads (default ~/Downloads) under the name shown, and run this again. Fetched
and converted recordings are kept in --work (default scripts/jungle/.work), so a rerun only fetches
what's missing, and it does nothing at all when the files it last built are all there and nothing
they're made from (these scripts, the recordings) has changed. Needs curl and ffmpeg (with libmp3lame).
"""
import argparse
import hashlib
import json
import shutil
import subprocess
import sys
import time
import unicodedata
from pathlib import Path
from urllib.parse import quote

from build_assets import build_assets
from extract_calls import extract_calls
from sources import CALLS, RECORDINGS

HERE = Path(__file__).resolve().parent
OUT_DIR = HERE.parent.parent / "public" / "sounds" / "jungle"
API = "https://commons.wikimedia.org/w/api.php"
USER_AGENT = "playtest-kit-jungle-sounds/1.0 (https://github.com/patcon/collective-intelligence-playtest-kit)"
PAUSE_S = 3  # between downloads, to stay under Commons' rate limit
RETRY_WAITS_S = (10, 30)


def commons_name(title):
    """The file's name as Commons (and a browser saving it) spells it."""
    return title.replace(" ", "_")


def page_url(title):
    return f"https://commons.wikimedia.org/wiki/File:{quote(commons_name(title))}"


def same_name(a, b):
    return unicodedata.normalize("NFC", a) == unicodedata.normalize("NFC", b)


def find_download(downloads, title):
    """A recording already downloaded by hand, if `downloads` has it."""
    if not downloads.is_dir():
        return None
    wanted = commons_name(title)
    return next((f for f in downloads.iterdir() if same_name(f.name, wanted) or same_name(f.name, title)), None)


def file_urls(titles):
    """Each title's original-file URL, from the Commons API (one request)."""
    result = subprocess.run(
        ["curl", "-sfG", "-A", USER_AGENT, API, "--data-urlencode", "action=query", "--data-urlencode", "format=json",
         "--data-urlencode", "prop=imageinfo", "--data-urlencode", "iiprop=url",
         "--data-urlencode", "titles=" + "|".join(f"File:{t}" for t in titles)],
        capture_output=True, text=True,
    )
    if result.returncode != 0:
        return {}
    pages = json.loads(result.stdout).get("query", {}).get("pages", {}).values()
    by_name = {commons_name(p["title"][len("File:"):]): p["imageinfo"][0]["url"] for p in pages if "imageinfo" in p}
    return {t: by_name.get(commons_name(t)) for t in titles}


def download(url, dest):
    """Fetches `url` to `dest`, retrying when rate-limited. True if it got an audio file."""
    for wait in (0, *RETRY_WAITS_S):
        time.sleep(wait)
        part = dest.with_suffix(dest.suffix + ".part")
        result = subprocess.run(
            ["curl", "-sL", "-A", USER_AGENT, "-o", str(part), "-w", "%{http_code} %{content_type}", url],
            capture_output=True, text=True,
        )
        status, _, content_type = result.stdout.partition(" ")
        if status == "200" and not content_type.startswith("text/"):
            part.rename(dest)
            return True
        part.unlink(missing_ok=True)
        if status not in ("429", "503"):
            break
    return False


def fetch(raw_dir, downloads):
    """Every recording into `raw_dir`, as `<name><ext>`. Returns the ones it couldn't get."""
    raw_dir.mkdir(parents=True, exist_ok=True)
    missing = {}
    for name, title in RECORDINGS.items():
        dest = raw_dir / (name + Path(title).suffix.lower())
        if dest.exists():
            continue
        found = find_download(downloads, title)
        if found:
            shutil.copyfile(found, dest)
            print(f"  from {downloads}: {found.name}")
        else:
            missing[name] = title
    urls = file_urls(list(missing.values())) if missing else {}
    failed = {}
    for name, title in missing.items():
        dest = raw_dir / (name + Path(title).suffix.lower())
        url = urls.get(title)
        print(f"  fetching {commons_name(title)}")
        if not (url and download(url, dest)):
            failed[name] = (title, url)
        time.sleep(PAUSE_S)
    return failed


def convert(raw_dir, wav_dir):
    """Every recording as 48 kHz mono WAV, named by its key in sources.py."""
    wav_dir.mkdir(parents=True, exist_ok=True)
    for name, title in RECORDINGS.items():
        src = raw_dir / (name + Path(title).suffix.lower())
        dest = wav_dir / f"{name}.wav"
        if not dest.exists() or dest.stat().st_mtime < src.stat().st_mtime:
            subprocess.run(["ffmpeg", "-nostdin", "-loglevel", "error", "-y", "-i", str(src), "-ac", "1", "-ar", "48000", str(dest)], check=True)


def fingerprint(raw_dir):
    """What the built files are made from: these scripts, and each recording's name and size."""
    digest = hashlib.sha256()
    for script in sorted(HERE.glob("*.py")):
        digest.update(script.read_bytes())
    for recording in sorted(raw_dir.iterdir()):
        digest.update(f"{recording.name}:{recording.stat().st_size}".encode())
    return digest.hexdigest()


def up_to_date(stamp, made_from):
    """Whether the last build was made from `made_from`, and every file it built is still there."""
    if not stamp.exists():
        return False
    last = json.loads(stamp.read_text())
    return last.get("made_from") == made_from and all((OUT_DIR / f).exists() for f in last.get("files", []))


def build(work, made_from):
    print("Converting")
    convert(work / "raw", work / "wav")
    print("Cutting calls")
    calls_dir = work / "calls"
    shutil.rmtree(calls_dir, ignore_errors=True)
    for prefix, spec in CALLS.items():
        extract_calls(work / "wav" / f"{prefix}.wav", calls_dir, prefix, *spec)
    print(f"Building {OUT_DIR}")
    for stale in OUT_DIR.glob("*.mp3"):
        stale.unlink()
    build_assets(work / "wav", calls_dir, OUT_DIR)
    files = sorted(f.name for f in OUT_DIR.glob("*.mp3"))
    (work / "built.json").write_text(json.dumps({"files": files, "made_from": made_from}, indent=1))
    print(f"Done: {len(files)} files")


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--downloads", type=Path, default=Path.home() / "Downloads")
    parser.add_argument("--work", type=Path, default=HERE / ".work")
    args = parser.parse_args()

    failed = fetch(args.work / "raw", args.downloads)
    if failed:
        print(f"\nCouldn't fetch {len(failed)} recording(s). Download each by hand into {args.downloads}, then run this again:")
        for title, url in failed.values():
            print(f"  {page_url(title)}")
            print(f"    save as {commons_name(title)}" + (f"  (file: {url})" if url else ""))
        sys.exit(1)

    made_from = fingerprint(args.work / "raw")
    if up_to_date(args.work / "built.json", made_from):
        print(f"Jungle sounds are up to date in {OUT_DIR}")
        return
    build(args.work, made_from)


if __name__ == "__main__":
    main()
