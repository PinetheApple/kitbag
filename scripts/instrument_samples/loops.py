import numpy as np

TAIL_LOOP_SECONDS = 0.5
TAIL_LOOP_SHARE = 0.25
EARLIEST_SHARE = 0.5
SEARCH_SECONDS = 0.3
CROSSFADE_SECONDS = 0.05
ENVELOPE_SECONDS = 0.05
SEAM_NEIGHBOURHOOD_SECONDS = 0.005
CREST_HOLD_SECONDS = 0.002
EPSILON = 1e-18
SUSTAIN_ATTACK_SECONDS = 0.8
SUSTAIN_CROSSFADE_SECONDS = 0.03
SUSTAIN_ENVELOPE_SECONDS = 0.25
RELEASE_DB = -6.0
RELEASE_MARGIN_SECONDS = 0.1
MIN_LOOP_SECONDS = 1.5
END_STEP_SECONDS = 0.01
GOOD_SEAM = 0.98
LEVEL_TOLERANCE_DB = 1.0
DB_PER_AMPLITUDE = 20


def moving_rms(x, width):
    kernel = np.ones(width) / width
    return np.sqrt(np.convolve(x ** 2, kernel, mode="same") + EPSILON)


def best_start(x, loop_end, rate):
    width = int(CROSSFADE_SECONDS * rate)
    reference = x[loop_end - width:loop_end]
    latest = loop_end - int(min(TAIL_LOOP_SECONDS * rate, TAIL_LOOP_SHARE * len(x)))
    earliest = max(latest - int(SEARCH_SECONDS * rate), int(EARLIEST_SHARE * len(x)))
    scores = []
    for start in range(earliest, latest):
        candidate = x[start - width:start]
        denom = np.linalg.norm(candidate) * np.linalg.norm(reference) + EPSILON
        scores.append(np.dot(candidate, reference) / denom)
    return earliest + int(np.argmax(scores))


def flatten(x, from_index, rate, seconds=ENVELOPE_SECONDS):
    envelope = moving_rms(x, int(seconds * rate))
    out = x.copy()
    out[from_index:] = x[from_index:] * envelope[from_index] / envelope[from_index:]
    return out


def crossfade(x, loop_start, loop_end, width):
    fade = np.sin(np.linspace(0.0, np.pi / 2, width)) ** 2
    seam = slice(loop_end - width, loop_end)
    x[seam] = x[seam] * (1.0 - fade) + x[loop_start - width:loop_start] * fade
    return x


def tail_loop(x, rate):
    loop_end = len(x)
    loop_start = best_start(x, loop_end, rate)
    width = int(CROSSFADE_SECONDS * rate)
    x = flatten(x, loop_start - width, rate)
    return loop_start, loop_end, crossfade(x, loop_start, loop_end, width)


def sustain_end(x, rate):
    attack = int(SUSTAIN_ATTACK_SECONDS * rate)
    envelope = moving_rms(x, int(ENVELOPE_SECONDS * rate))[attack:]
    floor = np.median(envelope) * 10 ** (RELEASE_DB / DB_PER_AMPLITUDE)
    return attack + int(np.nonzero(envelope > floor)[0][-1]) - int(RELEASE_MARGIN_SECONDS * rate)


def window_matches(x, reference, lo, hi):
    width = len(reference)
    span = x[lo - width:hi]
    size = 1 << int(np.ceil(np.log2(len(span) + width)))
    dot = np.fft.irfft(np.fft.rfft(span, size) * np.conj(np.fft.rfft(reference, size)), size)[:len(span) - width + 1]
    energy = np.concatenate([[0.0], np.cumsum(span ** 2)])
    norms = np.sqrt(np.maximum(energy[width:] - energy[:-width], 0.0) + EPSILON)
    level = np.linalg.norm(reference) + EPSILON
    return dot / (norms * level), np.abs(DB_PER_AMPLITUDE * np.log10(norms / level))


def candidate(x, loop_end, rate):
    width = int(SUSTAIN_CROSSFADE_SECONDS * rate)
    lo = int(SUSTAIN_ATTACK_SECONDS * rate) + width
    scores, level_db = window_matches(x, x[loop_end - width:loop_end], lo, loop_end - int(MIN_LOOP_SECONDS * rate))
    usable = np.where(level_db <= LEVEL_TOLERANCE_DB, scores, -1.0)
    good = np.nonzero(usable >= GOOD_SEAM)[0]
    pick = int(good[0]) if len(good) else int(np.argmax(usable))
    return float(usable[pick]), lo + pick, loop_end


# Seams at or above GOOD_SEAM count as equal, so the longest of them wins.
# A held bow swells and fades; flattening it keeps a drone at one level.
def sustain_loop(x, rate, max_frames):
    last = min(sustain_end(x, rate), max_frames)
    x = flatten(x, int(SUSTAIN_ATTACK_SECONDS * rate), rate, SUSTAIN_ENVELOPE_SECONDS)
    first = int((SUSTAIN_ATTACK_SECONDS + MIN_LOOP_SECONDS + SUSTAIN_CROSSFADE_SECONDS) * rate) + 1
    found = [candidate(x, end, rate) for end in range(last, first, -int(END_STEP_SECONDS * rate))]
    good = [f for f in found if f[0] >= GOOD_SEAM]
    score, loop_start, loop_end = max(good, key=lambda f: f[2] - f[1]) if good else max(found)
    x = crossfade(x[:loop_end].copy(), loop_start, loop_end, int(SUSTAIN_CROSSFADE_SECONDS * rate))
    return loop_start, loop_end, x, score


def seam_ratio(x, loop_start, loop_end, rate):
    around = int(SEAM_NEIGHBOURHOOD_SECONDS * rate)
    steps = np.abs(np.diff(x[loop_end - around:loop_end]))
    steps = np.concatenate([steps, np.abs(np.diff(x[loop_start:loop_start + around]))])
    seam = abs(x[loop_start] - x[loop_end - 1])
    return float(seam / (np.max(steps) + EPSILON))


def limit_crest(x, level, crest, rate):
    width = max(1, int(CREST_HOLD_SECONDS * rate))
    ceiling = crest * level
    wanted = np.minimum(1.0, ceiling / (np.abs(x) + EPSILON))
    padded = np.pad(wanted, width, mode="edge")
    windows = np.lib.stride_tricks.sliding_window_view(padded, 2 * width + 1)
    held = windows.min(axis=1)
    kernel = np.hanning(width + 2)[1:-1]
    smooth = np.convolve(np.pad(held, width, mode="edge"), kernel / kernel.sum(), mode="same")
    return x * smooth[width:-width]
