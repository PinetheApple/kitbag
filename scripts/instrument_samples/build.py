# /// script
# requires-python = ">=3.11"
# dependencies = ["numpy==2.5.5"]
# ///
import argparse
import hashlib
import json
import re
import subprocess
import sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
import loops  # noqa: E402
import pitch  # noqa: E402

RATE = 32000
LOW_NOTE = 36
HIGH_NOTE = 84
MAX_RMS = 0.1
HEADROOM = 0.89
CREST_LIMIT = HEADROOM / MAX_RMS
SCAN_SECONDS = 0.25
MEASURE_SECONDS = 1.0
HOP_SECONDS = 0.5
MEASURE_STARTS = (0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1.0)
HARMONICS = (1, 2, 3, 4)
FUNDAMENTAL = (1,)
PIANO_FUNDAMENTAL_FROM_MIDI = 72
SCAN_CENTS = 60
SCAN_STEPS = 31
CENTS_PER_OCTAVE = 1200
SOURCES = Path(__file__).resolve().parent / "sources.json"
ONSET_FRACTION = 0.02
PRE_ONSET_SECONDS = 0.002
LEVEL_WINDOW = 0.5
PERCUSSIVE_LEVEL_FROM = 0.05
MAX_SUSTAIN_SECONDS = 6.0
MIN_SEAM = 0.95
MAX_ZONE_CENTS = 50
NOTE_CLASSES = {"C": 0, "D": 2, "E": 4, "F": 5, "G": 7, "A": 9, "B": 11}
SEMITONES = 12
# Karoryfer names its cello samples an octave low: C1_mf_d.wav sounds at 65 Hz.
NAMED_OCTAVES_LOW = 1
ZONE_EXTRAS = ("source_url", "source_sha256", "seam_correlation")

INSTRUMENTS = {
    "piano": {
        "set": "FreePats Upright Piano KW (small), 2019-07-03",
        "download": "piano.7z",
        "licence": "CC0-1.0",
        "sfz": "UprightPianoKW-small-SFZ+FLAC-20190703/UprightPianoKW-small-20190703.sfz",
        "step": 3,
        "seconds": 3.0,
        "fundamental_from": PIANO_FUNDAMENTAL_FROM_MIDI,
    },
    "guitar": {
        "set": "FreePats Spanish Classical Guitar (nylon), 2019-06-18",
        "download": "guitar.7z",
        "licence": "CC0-1.0",
        "sfz": "SpanishClassicalGuitar-SFZ+FLAC-20190618/SpanishClassicalGuitar-20190618.sfz",
        "step": 3,
        "seconds": 2.5,
    },
    "strings": {
        "set": "Karoryfer x bigcat cello, commit 6fd75fb (2022-11-04), arco sustain, mf, round robin d",
        "url": "https://github.com/sfzinstruments/karoryfer-bigcat.cello",
        "licence": "CC0-1.0",
        "prefix": "cello-",
        "commit": "6fd75fbfc1dbb3109bf26220ba1adea46188a18b",
    },
}


def run(command, stdin=None):
    return subprocess.run(command, input=stdin, capture_output=True, check=True).stdout


def decode(path):
    raw = run(["ffmpeg", "-v", "error", "-i", str(path), "-ac", "1", "-ar", str(RATE),
               "-af", "aresample=resampler=soxr", "-f", "f32le", "-"])
    return np.frombuffer(raw, dtype=np.float32).astype(np.float64)


def encode(samples, path):
    run(["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ar", str(RATE), "-ac", "1", "-i", "-",
         "-sample_fmt", "s16", "-compression_level", "12", str(path)],
        stdin=samples.astype(np.float32).tobytes())


def sha256(path):
    return hashlib.sha256(Path(path).read_bytes()).hexdigest()


def nominal_hz(midi):
    return 440.0 * 2.0 ** ((midi - 69) / 12.0)


def dtft(x, hz):
    n = np.arange(len(x))
    window = np.hanning(len(x))
    return np.sum(window * x * np.exp(-2j * np.pi * hz * n / RATE))


def harmonic_hz(x, hz):
    scan = hz * 2 ** (np.linspace(-SCAN_CENTS, SCAN_CENTS, SCAN_STEPS) / CENTS_PER_OCTAVE)
    short = x[:int(SCAN_SECONDS * RATE)]
    coarse = max(scan, key=lambda f: abs(dtft(short, f)))
    window, hop = int(MEASURE_SECONDS * RATE), int(HOP_SECONDS * RATE)
    first, second = dtft(x[:window], coarse), dtft(x[hop:hop + window], coarse)
    slip = np.remainder(np.angle(second * np.conj(first)) - 2 * np.pi * coarse * hop / RATE + np.pi, 2 * np.pi) - np.pi
    return coarse + slip * RATE / (2 * np.pi * hop)


def unrolled(x, loop_start, loop_end, seconds):
    frames = int(seconds * RATE)
    out = list(x[:loop_end])
    while len(out) < frames:
        out.extend(x[loop_start:loop_end])
    return np.array(out[:frames])


def measure_cents(x, root, harmonics):
    hz = nominal_hz(root)
    estimates = [harmonic_hz(x, k * hz) / k for k in harmonics]
    return CENTS_PER_OCTAVE * np.log2(np.median(estimates) / hz)


def settled_cents(played, root, harmonics):
    starts = [measure_cents(played[int(s * RATE):], root, harmonics) for s in MEASURE_STARTS]
    return float(np.median(starts))


def onset(x):
    above = np.nonzero(np.abs(x) > ONSET_FRACTION * np.max(np.abs(x)))[0][0]
    return max(0, above - int(PRE_ONSET_SECONDS * RATE))


def sfz_regions(path):
    text = Path(path).read_text()
    regions = {}
    for block in text.split("<region>")[1:]:
        fields = dict(re.findall(r"(\w+)=(\S+)", block))
        key = int(fields.get("pitch_keycenter", fields.get("key", -1)))
        regions[key] = Path(path).parent / fields["sample"]
    return regions


def pick_roots(available, step):
    wanted = range(LOW_NOTE, HIGH_NOTE + 1, step)
    return sorted({min(available, key=lambda r: (abs(r - w), r)) for w in wanted})


def level(x, loop_start, loop_end, sustained):
    if sustained:
        window = x[loop_start:loop_end]
    else:
        begin = int(PERCUSSIVE_LEVEL_FROM * RATE)
        window = x[begin:begin + int(LEVEL_WINDOW * RATE)]
    return float(np.sqrt(np.mean(window ** 2)))


# High piano partials run sharp of whole multiples, so a harmonic median reads
# the fundamental several cents sharp there.
def measured_harmonics(spec, root):
    return FUNDAMENTAL if root >= spec.get("fundamental_from", HIGH_NOTE + 1) else HARMONICS


def sampled_zone(root, source, spec):
    x = decode(source)
    start = onset(x)
    x = x[start:start + int(spec["seconds"] * RATE)]
    loop_start, loop_end, x = loops.tail_loop(x, RATE)
    return measured(root, x, loop_start, loop_end, sustained=False, harmonics=measured_harmonics(spec, root))


def zone_cents(root, x, loop_start, loop_end, sustained, harmonics):
    if sustained:
        return pitch.mean_cents(x[loop_start:loop_end], nominal_hz(root), RATE)
    played = unrolled(x, loop_start, loop_end, max(MEASURE_STARTS) + MEASURE_SECONDS + HOP_SECONDS)
    return settled_cents(played, root, harmonics)


def measured(root, x, loop_start, loop_end, sustained, harmonics=HARMONICS):
    rms = level(x, loop_start, loop_end, sustained)
    limited = loops.limit_crest(x, rms, CREST_LIMIT, RATE)
    cents = zone_cents(root, x, loop_start, loop_end, sustained, harmonics)
    return {
        "root": root, "x": limited, "loop_start": loop_start, "loop_end": loop_end,
        "cents": round(cents, 3), "level": rms,
        "crest": float(np.max(np.abs(limited))) / rms,
    }


def encoded(name, zone, target, out_dir):
    file = f"{name}-{zone['root']:03d}.flac"
    encode(zone["x"] * target / zone["level"], out_dir / file)
    back = decode(out_dir / file)
    return {
        "root": zone["root"], "loop_start": zone["loop_start"], "loop_end": zone["loop_end"],
        "cents": zone["cents"], "source": zone["source"],
        **{key: zone[key] for key in ZONE_EXTRAS if key in zone},
        "file": file, "frames": len(back), "peak": round(float(np.max(np.abs(back))), 4),
        "rms": round(target, 4),
        "seam_ratio": round(loops.seam_ratio(back, zone["loop_start"], zone["loop_end"], RATE), 3),
        "sha256": sha256(out_dir / file),
    }


def build_sfz(name, spec, work):
    regions = sfz_regions(work / name / spec["sfz"])
    roots = pick_roots(list(regions), spec["step"])
    zones = []
    for root in roots:
        zone = sampled_zone(root, regions[root], spec)
        zone["source"] = str(regions[root].relative_to(work / name))
        zones.append(zone)
    return zones


def named_root(name, prefix):
    note, flat, octave = re.match(re.escape(prefix) + r"([A-G])(b?)(\d)_", name).groups()
    return SEMITONES * (int(octave) + 1 + NAMED_OCTAVES_LOW) + NOTE_CLASSES[note] - (1 if flat else 0)


def sustained_zone(root, path):
    x = decode(path)
    x = x[onset(x):]
    loop_start, loop_end, x, seam = loops.sustain_loop(x, RATE, int(MAX_SUSTAIN_SECONDS * RATE))
    if seam < MIN_SEAM:
        sys.exit(f"{path.name}: best loop seam correlates {seam:.3f}, below {MIN_SEAM}")
    if pitch.octave_above(x[loop_start:loop_end], nominal_hz(root), RATE):
        sys.exit(f"{path.name}: sounds an octave above MIDI {root}")
    zone = measured(root, x, loop_start, loop_end, sustained=True)
    if abs(zone["cents"]) > MAX_ZONE_CENTS:
        sys.exit(f"{path.name}: {zone['cents']} cents from MIDI {root}; wrong root?")
    zone["seam_correlation"] = round(seam, 4)
    return zone


def repo_path(url, commit):
    _, pinned, path = url.partition(f"/{commit}/")
    if not pinned:
        sys.exit(f"{url} is not pinned to commit {commit}")
    return path


def build_files(name, spec, work):
    zones = []
    for download in json.loads(SOURCES.read_text())["downloads"]:
        if not download["name"].startswith(spec["prefix"]):
            continue
        zone = sustained_zone(named_root(download["name"], spec["prefix"]), work / download["name"])
        zone["source"] = repo_path(download["url"], spec["commit"])
        zone.update(source_url=download["url"], source_sha256=download["sha256"])
        zones.append(zone)
    return sorted(zones, key=lambda z: z["root"])


def download_url(name):
    sources = json.loads(SOURCES.read_text())
    return next(d["url"] for d in sources["downloads"] if d["name"] == name)


def write_instrument(name, spec, zones, out_dir):
    lines = ["kitbag-instrument 1", f"rate {RATE}"]
    lines += [f"zone {z['root']} {z['cents']} {z['loop_start']} {z['loop_end']} {z['file']}" for z in zones]
    (out_dir / "instrument.txt").write_text("\n".join(lines) + "\n")
    manifest = {
        "instrument": name, "set": spec["set"], "url": spec.get("url") or download_url(spec["download"]),
        "licence": spec["licence"],
        "processing": "onset trim, resample to 32 kHz (soxr), loop, crest limit, common RMS, FLAC 16-bit mono",
        "zones": zones,
    }
    (out_dir / "manifest.json").write_text(json.dumps(manifest, indent=2) + "\n")


def require_ffmpeg():
    wanted = json.loads(SOURCES.read_text())["tools"]["ffmpeg"]
    first = run(["ffmpeg", "-version"]).decode().splitlines()[0]
    if f"version {wanted} " not in first:
        sys.exit(f"ffmpeg {wanted} is pinned so FLAC bytes match the manifests; found: {first}")


def check(out):
    bad = []
    for manifest in sorted(out.glob("*/manifest.json")):
        for zone in json.loads(manifest.read_text())["zones"]:
            path = manifest.parent / zone["file"]
            if not path.exists() or sha256(path) != zone["sha256"]:
                bad.append(str(path))
    for path in bad:
        print(f"sha256 differs from its manifest: {path}", file=sys.stderr)
    return 1 if bad else 0


def build(work, out):
    require_ffmpeg()
    built = {}
    for name, spec in INSTRUMENTS.items():
        builder = build_files if "prefix" in spec else build_sfz
        built[name] = builder(name, spec, work)
    crest = max(z["crest"] for zones in built.values() for z in zones)
    target = min(MAX_RMS, HEADROOM / crest)
    print(f"common RMS {target:.4f} ({20 * np.log10(target):.1f} dBFS), worst crest {crest:.2f}")
    for name, spec in INSTRUMENTS.items():
        out_dir = out / name
        out_dir.mkdir(parents=True, exist_ok=True)
        for stale in out_dir.glob("*.flac"):
            stale.unlink()
        zones = [encoded(name, z, target, out_dir) for z in built[name]]
        write_instrument(name, spec, zones, out_dir)
        print(name, len(zones), "zones, worst seam", max(z["seam_ratio"] for z in zones),
              "peak", max(z["peak"] for z in zones))
        for zone in built[name]:
            if "seam_correlation" in zone:
                print(f"  {zone['root']} cents {zone['cents']:+.2f} loop {zone['loop_start']}..{zone['loop_end']}"
                      f" seam {zone['seam_correlation']:.4f}")
    return 0


def main():
    parser = argparse.ArgumentParser(description="Builds or checks the tone instrument sample sets.")
    parser.add_argument("--check", type=Path, metavar="OUT", help="verify shipped FLACs against manifests")
    parser.add_argument("work", type=Path, nargs="?", help="directory holding the extracted downloads")
    parser.add_argument("out", type=Path, nargs="?", help="native/audio_core/assets/instruments")
    args = parser.parse_args()
    if args.check is not None:
        return check(args.check)
    if args.work is None or args.out is None:
        parser.error("work and out are required to build")
    return build(args.work, args.out)


if __name__ == "__main__":
    sys.exit(main())
