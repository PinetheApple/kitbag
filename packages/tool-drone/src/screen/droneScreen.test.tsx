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

  it('draws the twelve roots, the four voicings and the engine timbres', async () => {
    const { Panel } = setup();
    const screen = await mount(<Panel insets={INSETS} />);
    for (const key of KEYS) expect(screen.labelled(key)).toHaveLength(1);
    expect(checked(screen.byLabel('A'))).toBe(true);
    for (const text of ['Root', 'Root + 5th', 'Major', 'Minor'])
      expect(screen.has(text)).toBe(true);
    expect(screen.has('Diminished')).toBe(false);
    for (const timbre of CONSTANTS.timbres)
      expect(screen.has(timbre.name)).toBe(true);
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

  it('applies voicing, timbre, octave and fine tune live', async () => {
    const { fake, Panel } = setup();
    const screen = await mount(<Panel insets={INSETS} />);
    await screen.press('Play drone');
    fake.calls.length = 0;
    await screen.tap('Major');
    await screen.tap(CONSTANTS.timbres[2]?.name ?? '');
    await screen.adjust('Octave', 'increment');
    await screen.adjust('Fine tune', 'increment');
    expect(fake.calls).toEqual([
      ['setVoicing', DRONE, CONSTANTS.voicings.major],
      ['setTimbre', DRONE, CONSTANTS.timbres[2]?.id],
      ['setNote', DRONE, CONSTANTS.defaultNote + 12],
      ['setFineCents', DRONE, 1],
    ]);
    expect(screen.has('+1 ¢')).toBe(true);
    expect(screen.has('4')).toBe(true);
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
