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


def flatten(x, from_index, rate):
    envelope = moving_rms(x, int(ENVELOPE_SECONDS * rate))
    out = x.copy()
    out[from_index:] = x[from_index:] * envelope[from_index] / envelope[from_index:]
    return out


def tail_loop(x, rate):
    loop_end = len(x)
    loop_start = best_start(x, loop_end, rate)
    width = int(CROSSFADE_SECONDS * rate)
    x = flatten(x, loop_start - width, rate)
    fade = np.sin(np.linspace(0.0, np.pi / 2, width)) ** 2
    seam = slice(loop_end - width, loop_end)
    x[seam] = x[seam] * (1.0 - fade) + x[loop_start - width:loop_start] * fade
    return loop_start, loop_end, x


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
