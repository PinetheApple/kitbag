import { buildTheme, Slider } from '@kitbag/core-design';
import { StyleSheet } from 'react-native';
import { describe, expect, it, vi } from 'vitest';

import { register } from '../register.tsx';
import { CONSTANTS, fakeHost } from '../testing/fakeHost.test-helper.ts';
import { mount } from '../testing/harness.test-helper.tsx';

const INSETS = { top: 0, bottom: 0 };
const DRONE = CONSTANTS.voices.drone;
const SHARP_A4 = 442;
const KEYS = ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'];
const HALF = 0.5;
const PIANO_HOLD = 'Piano fades to a quiet hold, so the drone never stops.';
const GUITAR_HOLD = 'Guitar fades to a quiet hold, so the drone never stops.';
const HOLD_SUFFIX = 'fades to a quiet hold, so the drone never stops.';

function setup() {
  const fake = fakeHost();
  const plugin = register(fake.host);
  const Panel = plugin.screens.panel;
  return { fake, plugin, Panel };
}

function checked(node: { props: Record<string, unknown> }): boolean {
  return (
    (node.props.accessibilityState as { checked?: boolean }).checked === true
  );
}

describe('1a: the Drone off', () => {
  it('reads the root and voicing at arm’s length', async () => {
    const { Panel } = setup();
    const screen = await mount(<Panel insets={INSETS} />);
    expect(screen.has('Drone')).toBe(true);
    expect(screen.has('A3')).toBe(true);
    expect(screen.has('ROOT + 5TH · 220.0 HZ')).toBe(true);
  });

  it('starts on root + 5th, as drawn', async () => {
    const { Panel } = setup();
    const screen = await mount(<Panel insets={INSETS} />);
    const selected = screen
      .byLabel('Voicing')
      .findAll(
        (node) =>
          typeof node.type === 'string' &&
          node.props.accessibilityRole === 'radio' &&
          checked(node),
      )
      .map((node) => node.props.accessibilityLabel as string);
    expect(selected).toEqual(['Root + 5th']);
  });

  it('draws the twelve roots, the four voicings and the five instruments', async () => {
    const { Panel } = setup();
    const screen = await mount(<Panel insets={INSETS} />);
    for (const key of KEYS) expect(screen.labelled(key)).toHaveLength(1);
    expect(checked(screen.byLabel('A'))).toBe(true);
    for (const text of ['Root', 'Root + 5th', 'Major', 'Minor'])
      expect(screen.has(text)).toBe(true);
    expect(screen.has('Diminished')).toBe(false);
    const instruments = screen
      .byLabel('Instrument')
      .findAll(
        (node) =>
          typeof node.type === 'string' &&
          node.props.accessibilityRole === 'radio',
      )
      .map((node) => node.props.accessibilityLabel as string);
    expect(instruments).toEqual(['Piano', 'Pad', 'Guitar', 'Strings', 'Sine']);
    for (const retired of ['Soft', 'Reed', 'Organ'])
      expect(screen.has(retired)).toBe(false);
  });

  it('starts on the shared Piano, with its quiet-hold line', async () => {
    const { Panel } = setup();
    const screen = await mount(<Panel insets={INSETS} />);
    expect(checked(screen.byLabel('Piano'))).toBe(true);
    expect(screen.has(PIANO_HOLD)).toBe(true);
  });

  it('auditions the root in a picked instrument while off', async () => {
    const { fake, Panel } = setup();
    const screen = await mount(<Panel insets={INSETS} />);
    await screen.tap('Pad');
    expect(fake.calls).toEqual([
      ['setInstrument', CONSTANTS.instruments[1]?.id],
      ['audition', CONSTANTS.defaultNote],
    ]);
    expect(checked(screen.byLabel('Pad'))).toBe(true);
  });

  it.each([
    ['Piano', true],
    ['Pad', false],
    ['Guitar', true],
    ['Strings', false],
    ['Sine', false],
  ] as const)('shows the quiet-hold line for %s: %s', async (name, shown) => {
    const { Panel } = setup();
    const screen = await mount(<Panel insets={INSETS} />);
    await screen.tap(name);
    expect(screen.has(`${name} ${HOLD_SUFFIX}`)).toBe(shown);
    expect(screen.texts().filter((t) => t.endsWith(HOLD_SUFFIX))).toHaveLength(
      shown ? 1 : 0,
    );
  });

  it('lists octave, fine tune, A4 and volume', async () => {
    const { Panel } = setup();
    const screen = await mount(<Panel insets={INSETS} />);
    for (const text of [
      'Octave',
      '3',
      'Fine tune',
      '0 ¢',
      'A4 reference',
      '440 Hz',
      'Volume',
    ])
      expect(screen.has(text)).toBe(true);
  });

  it('offers Play in the dock and says it plays with the metronome', async () => {
    const { Panel } = setup();
    const screen = await mount(<Panel insets={INSETS} />);
    expect(screen.labelled('Play drone')).toHaveLength(1);
    expect(screen.has('Plays with the metronome.')).toBe(true);
  });

  it('only sets a root while off, without sounding', async () => {
    const { fake, Panel } = setup();
    const screen = await mount(<Panel insets={INSETS} />);
    await screen.press('C');
    expect(screen.has('C3')).toBe(true);
    expect(fake.calls).toEqual([]);
    expect(screen.labelled('Play drone')).toHaveLength(1);
  });
});

describe('1b: the Drone playing', () => {
  it('starts the drone voice and offers Stop', async () => {
    const { fake, Panel } = setup();
    const screen = await mount(<Panel insets={INSETS} />);
    await screen.press('Play drone');
    expect(fake.calls.at(-1)).toEqual(['start', DRONE]);
    expect(screen.labelled('Stop drone')).toHaveLength(1);
    expect(screen.has('Keeps playing when you leave this screen.')).toBe(true);
  });

  it('applies voicing, instrument, octave and fine tune live', async () => {
    const { fake, Panel } = setup();
    const screen = await mount(<Panel insets={INSETS} />);
    await screen.press('Play drone');
    fake.calls.length = 0;
    await screen.tap('Major');
    await screen.tap('Guitar');
    await screen.adjust('Octave', 'increment');
    await screen.adjust('Fine tune', 'increment');
    expect(fake.calls).toEqual([
      ['setVoicing', DRONE, CONSTANTS.voicings.major],
      ['setInstrument', CONSTANTS.instruments[2]?.id],
      ['audition', CONSTANTS.defaultNote],
      ['setNote', DRONE, CONSTANTS.defaultNote + 12],
      ['setFineCents', DRONE, 1],
    ]);
    expect(screen.has('+1 ¢')).toBe(true);
    expect(screen.has('4')).toBe(true);
    expect(screen.has(GUITAR_HOLD)).toBe(true);
  });

  it('sends the volume while it is dragged', async () => {
    const { fake, Panel } = setup();
    const screen = await mount(<Panel insets={INSETS} />);
    await screen.press('Play drone');
    fake.calls.length = 0;
    const slider = screen.root.findByType(Slider);
    await screen.run(() => {
      (slider.props.onSlide as (at: number) => void)(HALF / 2);
    });
    expect(fake.calls).toEqual([['setLevel', DRONE, HALF / 2]]);
  });

  it('stops with Stop', async () => {
    const { fake, Panel } = setup();
    const screen = await mount(<Panel insets={INSETS} />);
    await screen.press('Play drone');
    await screen.press('Stop drone');
    expect(fake.calls.at(-1)).toEqual(['stop', DRONE]);
    expect(screen.labelled('Play drone')).toHaveLength(1);
  });
});

describe('1c: A4 shared with the Tuner', () => {
  it('opens the shared A4 sheet, saying it also sets the Tuner', async () => {
    const { Panel } = setup();
    const screen = await mount(<Panel insets={INSETS} />);
    await screen.press('A4 reference, 440 hertz');
    expect(screen.has('415–466 Hz · also sets the Tuner')).toBe(true);
    expect(screen.has('Reset to 440 Hz')).toBe(true);
  });

  it('writes the one shared A4, and the row and readout follow it', async () => {
    const { fake, Panel } = setup();
    const screen = await mount(<Panel insets={INSETS} />);
    await screen.press('A4 reference, 440 hertz');
    await screen.adjust('A4 reference', 'increment');
    await screen.adjust('A4 reference', 'increment');
    expect(fake.a4Writes).toEqual([441, SHARP_A4]);
    expect(screen.labelled('A4 reference, 442 hertz')).toHaveLength(1);
    expect(screen.has('ROOT + 5TH · 221.0 HZ')).toBe(true);
  });

  it('follows an A4 the Tuner sets', async () => {
    const { fake, Panel } = setup();
    const screen = await mount(<Panel insets={INSETS} />);
    await screen.run(() => {
      fake.host.a4.setHz(SHARP_A4);
    });
    expect(screen.has('442 Hz')).toBe(true);
  });
});

describe('both themes', () => {
  it.each(['dark', 'light'] as const)(
    'marks the chosen root with the %s active-chip fill',
    async (mode) => {
      const { Panel } = setup();
      const screen = await mount(<Panel insets={INSETS} />, mode);
      const [key] = screen
        .byLabel('A')
        .findAll((node) => String(node.type) === 'View');
      const style = StyleSheet.flatten(key?.props.style) as {
        backgroundColor?: string;
      };
      expect(style.backgroundColor).toBe(buildTheme(mode).activeControlFill);
    },
  );
});

describe('1d: the drone sheet inside a trainer', () => {
  function sheet() {
    const { fake, plugin } = setup();
    const { Sheet } = plugin.drone;
    const onClose = vi.fn();
    return { fake, plugin, onClose, element: <Sheet onClose={onClose} /> };
  }

  it('shows the panel with no readout and a Stop in its title', async () => {
    const { plugin, element } = sheet();
    plugin.drone.actions.play();
    const screen = await mount(element);
    expect(screen.has('Drone')).toBe(true);
    expect(screen.has('Stop drone')).toBe(true);
    expect(screen.has('A3')).toBe(false);
    expect(screen.labelled('A')).toHaveLength(1);
  });

  it('draws the instrument row and its hold line, as in the panel', async () => {
    const { fake, element } = sheet();
    const screen = await mount(element);
    expect(checked(screen.byLabel('Piano'))).toBe(true);
    expect(screen.has(PIANO_HOLD)).toBe(true);
    await screen.tap('Strings');
    expect(fake.calls).toEqual([
      ['setInstrument', CONSTANTS.instruments[3]?.id],
      ['audition', CONSTANTS.defaultNote],
    ]);
    expect(screen.texts().some((t) => t.endsWith(HOLD_SUFFIX))).toBe(false);
  });

  it('opens the shared A4 sheet over itself', async () => {
    const { fake, element } = sheet();
    const screen = await mount(element);
    await screen.press('A4 reference, 440 hertz');
    expect(screen.has('415–466 Hz · also sets the Tuner')).toBe(true);
    expect(screen.labelled('A')).toHaveLength(1);
    await screen.adjust('A4 reference', 'increment');
    expect(fake.a4Writes).toEqual([441]);
  });

  it('shows an A4 the Tuner sets', async () => {
    const { fake, element } = sheet();
    const screen = await mount(element);
    await screen.run(() => {
      fake.host.a4.setHz(SHARP_A4);
    });
    expect(screen.labelled('A4 reference, 442 hertz')).toHaveLength(1);
  });

  it('plays and stops from its title', async () => {
    const { fake, element } = sheet();
    const screen = await mount(element);
    await screen.tap('Play drone');
    expect(fake.calls.at(-1)).toEqual(['start', DRONE]);
    await screen.tap('Stop drone');
    expect(fake.calls.at(-1)).toEqual(['stop', DRONE]);
  });

  it('closes through onClose once dismissed', async () => {
    const { onClose, element } = sheet();
    const screen = await mount(element);
    await screen.press('Close drone');
    expect(onClose).toHaveBeenCalledOnce();
  });
});

describe('the published drone', () => {
  it('plays from its actions, and the panel shows it on', async () => {
    const { plugin, Panel } = setup();
    plugin.drone.actions.play();
    const screen = await mount(<Panel insets={INSETS} />);
    expect(screen.labelled('Stop drone')).toHaveLength(1);
    await screen.run(() => {
      plugin.drone.actions.stop();
    });
    expect(screen.labelled('Play drone')).toHaveLength(1);
  });

  it('sets the root from its actions, as the panel shows it', async () => {
    const { plugin, Panel } = setup();
    plugin.drone.actions.setRoot(0);
    const screen = await mount(<Panel insets={INSETS} />);
    expect(screen.has('C3')).toBe(true);
  });
});
