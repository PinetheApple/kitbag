import numpy as np

# Mirrors native/audio_core/tools/tone/tone_period.cpp, which checks the rendered result.

WINDOW_SECONDS = 0.1
HOP_SECONDS = 0.05
BASELINE_SECONDS = 0.025
SEARCH_CENTS = 100
REFINE_SHARE = 0.125
MIN_REFINE_SPAN = 2
CENTS_PER_OCTAVE = 1200
MIN_HALF_PERIOD_DIFFERENCE = 0.5


def difference(x, width, lag):
    return float(np.sum((x[:width] - x[lag:lag + width]) ** 2))


def lag_at_minimum(x, width, lo, hi):
    d = np.array([difference(x, width, lag) for lag in range(lo, hi + 1)])
    i = int(np.argmin(d))
    if i == 0 or i == len(d) - 1:
        return np.nan
    curve = d[i - 1] - 2 * d[i] + d[i + 1]
    shift = 0.5 * (d[i - 1] - d[i + 1]) / curve if curve > 0 else 0.0
    return lo + i + shift


def window_hz(x, width, hz, rate):
    period = rate / hz
    spread = 2 ** (SEARCH_CENTS / CENTS_PER_OCTAVE)
    one = lag_at_minimum(x, width, int(np.floor(period / spread)) - 1, int(np.ceil(period * spread)) + 1)
    periods = max(1, round(BASELINE_SECONDS * hz))
    if periods == 1 or not np.isfinite(one):
        return rate / one
    guess = round(one * periods)
    span = max(MIN_REFINE_SPAN, round(one * REFINE_SHARE))
    return periods * rate / lag_at_minimum(x, width, guess - span, guess + span)


def reach(hz, rate):
    return int(WINDOW_SECONDS * rate) + int((round(BASELINE_SECONDS * hz) + 2) * rate / hz)


# The mean, not the median: a seamless loop holds a whole number of cycles, so
# its pitch over time is the mean frequency.
def mean_cents(x, hz, rate):
    width, hop = int(WINDOW_SECONDS * rate), int(HOP_SECONDS * rate)
    estimates = [window_hz(x[s:], width, hz, rate) for s in range(0, len(x) - reach(hz, rate), hop)]
    estimates = [e for e in estimates if np.isfinite(e)]
    if not estimates:
        raise ValueError(f"no usable pitch estimate near {hz:.2f} Hz")
    return float(CENTS_PER_OCTAVE * np.log2(np.mean(estimates) / hz))


# A tone an octave above hz also has a minimum at hz's period; at half that
# period only the true octave keeps a small difference.
def octave_above(x, hz, rate):
    width = int(WINDOW_SECONDS * rate)
    half = round(rate / hz / 2)
    return difference(x, width, half) < MIN_HALF_PERIOD_DIFFERENCE * float(np.sum(x[:width] ** 2))
