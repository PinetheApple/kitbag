import struct
from collections import namedtuple
from dataclasses import dataclass

KEY_RANGE = 43
INSTRUMENT = 41
SAMPLE_ID = 53
FINE_TUNE = 52
COARSE_TUNE = 51
ROOT_KEY = 58
VORBIS = 0x10
FULL_KEY_RANGE = 0x7F00
CENTS_PER_SEMITONE = 100
SIGN_BIT = 0x8000
WORD = 0x10000
LOW_BYTE = 0xFF
BYTE_BITS = 8

PresetHeader = namedtuple("PresetHeader", "name program bank first_bag library genre morphology")


@dataclass
class Sample:
    name: str
    start: int
    end: int
    loop_start: int
    loop_end: int
    rate: int
    pitch: int
    correction: int
    link: int
    kind: int


@dataclass
class Zone:
    low: int
    high: int
    root: int
    cents: int
    sample: Sample


def chunks(data, offset, end):
    while offset < end:
        tag, size = struct.unpack_from("<4sI", data, offset)
        yield tag.decode("latin-1"), offset + 8, size
        offset += 8 + size + (size & 1)


def lists(data):
    found = {}
    for tag, start, size in chunks(data, 12, len(data)):
        if tag != "LIST":
            continue
        kind = data[start:start + 4].decode("latin-1")
        for sub, sub_start, sub_size in chunks(data, start + 4, start + size):
            found[(kind, sub)] = (sub_start, sub_size)
    return found


def records(data, where, fmt):
    start, size = where
    step = struct.calcsize(fmt)
    return [struct.unpack_from(fmt, data, start + i * step) for i in range(size // step)]


def generators(gens, bags, index):
    out = {}
    for gen in gens[bags[index][0]:bags[index + 1][0]]:
        out[gen[0]] = gen[1]
    return out


def preset_instruments(pdta, bank, program):
    headers = [PresetHeader(*record) for record in pdta["phdr"]]
    for i, header in enumerate(headers[:-1]):
        if header.bank == bank and header.program == program:
            first, last = header.first_bag, headers[i + 1].first_bag
            for b in range(first, last):
                gens = generators(pdta["pgen"], pdta["pbag"], b)
                if INSTRUMENT in gens:
                    yield gens[INSTRUMENT]
            return
    raise ValueError(f"no preset {bank}:{program}")


def to_signed(value):
    return value - WORD if value & SIGN_BIT else value


def instrument_zones(pdta, instrument, samples):
    first, last = pdta["inst"][instrument][1], pdta["inst"][instrument + 1][1]
    for b in range(first, last):
        gens = generators(pdta["igen"], pdta["ibag"], b)
        if SAMPLE_ID not in gens:
            continue
        sample = samples[gens[SAMPLE_ID]]
        key = gens.get(KEY_RANGE, FULL_KEY_RANGE)
        root = gens.get(ROOT_KEY, sample.pitch)
        coarse = to_signed(gens.get(COARSE_TUNE, 0))
        cents = to_signed(gens.get(FINE_TUNE, 0)) + CENTS_PER_SEMITONE * coarse
        yield Zone(key & LOW_BYTE, key >> BYTE_BITS, root, cents, sample)


def read_preset(path, bank, program):
    with open(path, "rb") as handle:
        data = handle.read()
    found = lists(data)
    pdta = {
        "phdr": records(data, found[("pdta", "phdr")], "<20sHHHIII"),
        "pbag": records(data, found[("pdta", "pbag")], "<HH"),
        "pgen": records(data, found[("pdta", "pgen")], "<HH"),
        "inst": records(data, found[("pdta", "inst")], "<20sH"),
        "ibag": records(data, found[("pdta", "ibag")], "<HH"),
        "igen": records(data, found[("pdta", "igen")], "<HH"),
    }
    samples = [Sample(r[0].split(b"\0")[0].decode("latin-1"), *r[1:]) for r in records(data, found[("pdta", "shdr")], "<20sIIIIIBbHH")]
    zones = [z for i in preset_instruments(pdta, bank, program) for z in instrument_zones(pdta, i, samples)]
    smpl = found[("sdta", "smpl")]
    return data, smpl[0], zones
