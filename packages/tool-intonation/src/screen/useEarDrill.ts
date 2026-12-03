import type { ToolTone } from '@kitbag/core-plugin-api';
import { sliderGeometry } from '@kitbag/core-design';
import { useCallback, useEffect, useRef, useState } from 'react';
import { usePanGesture } from 'react-native-gesture-handler';
import { useSharedValue, type SharedValue } from 'react-native-reanimated';
import { scheduleOnRN, scheduleOnUI } from 'react-native-worklets';

import type { EarSettings } from '../context.ts';
import type { TrainerDrone } from '../drone.ts';
import {
  answerEar,
  detuneOffset,
  earRecord,
  earSummary,
  isEarSessionDone,
  startEarSession,
  type EarSession,
  type EarSessionRecord,
  type EarSummary,
  type IntonationTarget,
} from '../logic.ts';
import { clampGrip, gripFromDrag, missOf, toneDetune } from './stripMath.ts';

export type DrillPhase = 'idle' | 'listening' | 'result';

export interface DrillState {
  readonly phase: DrillPhase;
  readonly session: EarSession;
  readonly offsetCents: number;
  readonly tightened: boolean;
  readonly summary: EarSummary | null;
}

export interface EarDrillOptions {
  readonly tone: ToolTone;
  readonly drone: TrainerDrone;
  readonly settings: EarSettings;
  readonly target: IntonationTarget;
  readonly onRecord: (record: EarSessionRecord) => void;
}

export interface EarDrill {
  readonly state: DrillState;
  readonly grip: SharedValue<number>;
  readonly dragging: SharedValue<number>;
  readonly stripWidth: SharedValue<number>;
  readonly drag: ReturnType<typeof usePanGesture>;
  readonly start: () => void;
  readonly check: () => void;
  readonly next: () => void;
  readonly stop: () => void;
  readonly nudge: (cents: number) => void;
  readonly closeSummary: () => void;
}

const DRAGGING = 1;
const AT_REST = 0;

function idleState(settings: EarSettings): DrillState {
  return {
    phase: 'idle',
    session: startEarSession(settings.startBand, settings.limit),
    offsetCents: 0,
    tightened: false,
    summary: null,
  };
}

function useLatest<T>(value: T) {
  const ref = useRef(value);
  ref.current = value;
  return ref;
}

export function useEarDrill(options: EarDrillOptions): EarDrill {
  const { tone, settings } = options;
  const { note } = tone.constants.voices;
  const bounds = tone.constants.detuneCentsBounds;
  const writeDetune = tone.writeDetune;
  const [state, setState] = useState(() => idleState(settings));
  const latest = useLatest({ state, options });
  const startedAt = useRef(0);
  const grip = useSharedValue(0);
  const origin = useSharedValue(0);
  const offset = useSharedValue(0);
  const armed = useSharedValue(false);
  const dragging = useSharedValue(AT_REST);
  const stripWidth = useSharedValue(0);

  const retune = useCallback(
    (cents: number) => {
      'worklet';
      grip.value = cents;
      writeDetune(note, toneDetune(offset.value, cents, bounds));
    },
    [grip, offset, writeDetune, note, bounds],
  );

  const nudgeOnUi = useCallback(
    (cents: number) => {
      'worklet';
      if (!armed.value) return;
      retune(clampGrip(grip.value + cents));
    },
    [armed, grip, retune],
  );

  const sound = useCallback(
    async (offsetCents: number): Promise<boolean> => {
      offset.value = offsetCents;
      scheduleOnUI(retune, 0);
      const started = await tone.start(note);
      armed.value = started === tone.constants.ok;
      return armed.value;
    },
    [offset, retune, tone, note, armed],
  );

  const finish = useCallback(
    (session: EarSession) => {
      armed.value = false;
      void tone.stop(note);
      const record = earRecord(session, {
        id: String(startedAt.current),
        startedAtMs: startedAt.current,
        target: latest.current.options.target,
      });
      if (record !== null) latest.current.options.onRecord(record);
      const summary = record === null ? null : earSummary(session);
      setState((now) => ({ ...now, phase: 'idle', summary }));
      scheduleOnUI(retune, 0);
    },
    [armed, tone, note, latest, retune],
  );

  const submit = useCallback(() => {
    const now = latest.current.state;
    if (now.phase !== 'listening') return;
    armed.value = false;
    void tone.stop(note);
    const session = answerEar(now.session, missOf(now.offsetCents, grip.value));
    setState({
      ...now,
      phase: 'result',
      session,
      tightened: session.band !== now.session.band,
    });
    if (isEarSessionDone(session)) finish(session);
  }, [latest, armed, tone, note, grip, finish]);

  const start = useCallback(() => {
    void (async () => {
      const {
        settings: chosen,
        target: aim,
        drone: live,
      } = latest.current.options;
      if (!live.installed) return;
      if (!live.on) live.play();
      await tone.setNote(note, aim.rootMidi);
      await tone.setInterval(note, aim.intervalIndex);
      const session = startEarSession(chosen.startBand, chosen.limit);
      const offsetCents = detuneOffset(session.band, Math.random);
      startedAt.current = Date.now();
      if (!(await sound(offsetCents))) return;
      setState({
        phase: 'listening',
        session,
        offsetCents,
        tightened: false,
        summary: null,
      });
    })();
  }, [latest, tone, note, sound]);

  const next = useCallback(() => {
    const now = latest.current.state;
    if (now.phase !== 'result') return;
    const offsetCents = detuneOffset(now.session.band, Math.random);
    void sound(offsetCents).then((ok) => {
      if (ok) setState({ ...now, phase: 'listening', offsetCents });
    });
  }, [latest, sound]);

  const stop = useCallback(() => {
    const now = latest.current.state;
    if (now.session.answered > 0) {
      finish(now.session);
      return;
    }
    armed.value = false;
    void tone.stop(note);
    setState(idleState(latest.current.options.settings));
    scheduleOnUI(retune, 0);
  }, [latest, finish, armed, tone, note, retune]);

  const nudge = useCallback(
    (cents: number) => {
      scheduleOnUI(nudgeOnUi, cents);
    },
    [nudgeOnUi],
  );

  const closeSummary = useCallback(() => {
    setState((now) => ({ ...now, summary: null }));
  }, []);

  const drag = usePanGesture({
    activeOffsetX: [-sliderGeometry.dragSlop, sliderGeometry.dragSlop],
    onActivate: () => {
      if (!armed.value) return;
      origin.value = grip.value;
      dragging.value = DRAGGING;
    },
    onUpdate: (event) => {
      if (dragging.value !== DRAGGING || !armed.value) return;
      retune(gripFromDrag(origin.value, event.translationX, stripWidth.value));
    },
    onDeactivate: (event) => {
      if (dragging.value !== DRAGGING) return;
      dragging.value = AT_REST;
      if (!event.canceled) scheduleOnRN(submit);
    },
  });

  useEffect(
    () => () => {
      void tone.stop(note);
    },
    [tone, note],
  );

  return {
    state,
    grip,
    dragging,
    stripWidth,
    drag,
    start,
    check: submit,
    next,
    stop,
    nudge,
    closeSummary,
  };
}
