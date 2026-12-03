# /// script
# requires-python = ">=3.11"
# dependencies = ["numpy>=2"]
# ///
import argparse
import hashlib
import json
import re
import subprocess
import sys
import tempfile
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
import loops  # noqa: E402
import sf3  # noqa: E402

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
ONSET_FRACTION = 0.02
PRE_ONSET_SECONDS = 0.002
LEVEL_WINDOW = 0.5
PERCUSSIVE_LEVEL_FROM = 0.05

INSTRUMENTS = {
    "piano": {
        "set": "FreePats Upright Piano KW (small), 2019-07-03",
        "url": "https://freepats.zenvoid.org/Piano/UprightPianoKW/UprightPianoKW-small-SFZ+FLAC-20190703.7z",
        "licence": "CC0-1.0",
        "sfz": "UprightPianoKW-small-SFZ+FLAC-20190703/UprightPianoKW-small-20190703.sfz",
        "step": 3,
        "seconds": 3.0,
    },
    "guitar": {
        "set": "FreePats Spanish Classical Guitar (nylon), 2019-06-18",
        "url": "https://freepats.zenvoid.org/Guitar/SpanishClassicalGuitar/SpanishClassicalGuitar-SFZ+FLAC-20190618.7z",
        "licence": "CC0-1.0",
        "sfz": "SpanishClassicalGuitar-SFZ+FLAC-20190618/SpanishClassicalGuitar-20190618.sfz",
        "step": 3,
        "seconds": 2.5,
    },
    "strings": {
        "set": "MuseScore_General 0.2, preset 000:049 Strings Slow (left channel)",
        "url": "https://ftp.osuosl.org/pub/musescore/soundfont/MuseScore_General/MuseScore_General.sf3",
        "licence": "MIT (FluidR3Mono lineage; notices in LICENSE-MuseScore_General.md)",
        "preset": (0, 49),
        "step": 2,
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
    scan = hz * 2 ** (np.linspace(-60, 60, 31) / 1200)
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


def measure_cents(x, root):
    hz = nominal_hz(root)
    estimates = [harmonic_hz(x, k * hz) / k for k in HARMONICS]
    return 1200 * np.log2(np.median(estimates) / hz)


def settled_cents(played, root):
    starts = [measure_cents(played[int(s * RATE):], root) for s in MEASURE_STARTS]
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


def level(zone):
    x = zone["x"]
    if zone["sustained"]:
        window = x[zone["loop_start"]:zone["loop_end"]]
    else:
        begin = int(PERCUSSIVE_LEVEL_FROM * RATE)
        window = x[begin:begin + int(LEVEL_WINDOW * RATE)]
    return float(np.sqrt(np.mean(window ** 2)))


def sampled_zone(name, root, source, _out_dir, extra):
    x = decode(source)
    start = onset(x)
    x = x[start:start + int(extra["seconds"] * RATE)]
    loop_start, loop_end, x = loops.tail_loop(x, RATE)
    return measured(root, x, loop_start, loop_end, sustained=False)


def measured(root, x, loop_start, loop_end, sustained):
    zone = {"root": root, "x": x, "loop_start": loop_start, "loop_end": loop_end, "sustained": sustained}
    played = unrolled(x, loop_start, loop_end, max(MEASURE_STARTS) + MEASURE_SECONDS + HOP_SECONDS)
    zone["cents"] = round(settled_cents(played, root), 3)
    zone["level"] = level(zone)
    zone["x"] = loops.limit_crest(x, zone["level"], CREST_LIMIT, RATE)
    zone["crest"] = float(np.max(np.abs(zone["x"]))) / zone["level"]
    return zone


def encoded(name, zone, target, out_dir):
    file = f"{name}-{zone['root']:03d}.flac"
    encode(zone.pop("x") * target / zone.pop("level"), out_dir / file)
    back = decode(out_dir / file)
    zone.pop("crest")
    zone.pop("sustained")
    zone.update({
        "file": file, "frames": len(back), "peak": round(float(np.max(np.abs(back))), 4),
        "rms": round(target, 4),
        "seam_ratio": round(loops.seam_ratio(back, zone["loop_start"], zone["loop_end"], RATE), 3),
        "sha256": sha256(out_dir / file),
    })
    return zone


def build_sfz(name, spec, work):
    regions = sfz_regions(work / name / spec["sfz"])
    roots = pick_roots(list(regions), spec["step"])
    zones = []
    for root in roots:
        zone = sampled_zone(name, root, regions[root], None, spec)
        zone["source"] = str(regions[root].relative_to(work / name))
        zones.append(zone)
    return zones


def build_sf3(name, spec, work):
    data, base, zones = sf3.read_preset(work / "MuseScore_General.sf3", *spec["preset"])
    left = {z.root: z for z in zones if z.sample.name.endswith("L")}
    roots = pick_roots(list(left), spec["step"])
    out = []
    for root in roots:
        sample = left[root].sample
        with tempfile.NamedTemporaryFile(suffix=".ogg") as blob:
            blob.write(data[base + sample.start:base + sample.end])
            blob.flush()
            x = decode(blob.name)
        x = x[:sample.loop_end]
        zone = measured(root, x, sample.loop_start, sample.loop_end, sustained=True)
        zone["source"] = f"MuseScore_General.sf3 sample '{sample.name}'"
        out.append(zone)
    return out


def write_instrument(name, spec, zones, out_dir):
    lines = ["kitbag-instrument 1", f"rate {RATE}"]
    lines += [f"zone {z['root']} {z['cents']} {z['loop_start']} {z['loop_end']} {z['file']}" for z in zones]
    (out_dir / "instrument.txt").write_text("\n".join(lines) + "\n")
    manifest = {
        "instrument": name, "set": spec["set"], "url": spec["url"], "licence": spec["licence"],
        "processing": "onset trim, resample to 32 kHz (soxr), loop, crest limit, common RMS, FLAC 16-bit mono",
        "zones": zones,
    }
    (out_dir / "manifest.json").write_text(json.dumps(manifest, indent=2) + "\n")


def main():
    parser = argparse.ArgumentParser(description="Builds the tone instrument sample sets.")
    parser.add_argument("work", type=Path, help="directory holding the extracted downloads")
    parser.add_argument("out", type=Path, help="native/audio_core/assets/instruments")
    args = parser.parse_args()
    built = {}
    for name, spec in INSTRUMENTS.items():
        builder = build_sf3 if "preset" in spec else build_sfz
        built[name] = builder(name, spec, args.work)
    crest = max(z["crest"] for zones in built.values() for z in zones)
    target = min(MAX_RMS, HEADROOM / crest)
    print(f"common RMS {target:.4f} ({20 * np.log10(target):.1f} dBFS), worst crest {crest:.2f}")
    for name, spec in INSTRUMENTS.items():
        out_dir = args.out / name
        out_dir.mkdir(parents=True, exist_ok=True)
        for stale in out_dir.glob("*.flac"):
            stale.unlink()
        zones = [encoded(name, z, target, out_dir) for z in built[name]]
        write_instrument(name, spec, zones, out_dir)
        print(name, len(zones), "zones, worst seam", max(z["seam_ratio"] for z in zones),
              "peak", max(z["peak"] for z in zones))


if __name__ == "__main__":
    main()
