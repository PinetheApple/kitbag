import type { ToolHaptics, ToolTone } from '@kitbag/core-plugin-api';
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
  readonly startFailed: boolean;
}

export interface EarDrillOptions {
  readonly tone: ToolTone;
  readonly haptics: ToolHaptics;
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
    startFailed: false,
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
  const starting = useRef(false);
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

  const silence = useCallback(() => {
    armed.value = false;
    void tone.stop(note);
  }, [armed, tone, note]);

  const sound = useCallback(
    async (offsetCents: number): Promise<boolean> => {
      offset.value = offsetCents;
      scheduleOnUI(retune, 0);
      const ok = await tone
        .start(note)
        .then((result) => result === tone.constants.ok)
        .catch(() => false);
      armed.value = ok;
      return ok;
    },
    [offset, retune, tone, note, armed],
  );

  const record = useCallback(
    (session: EarSession) => {
      const made = earRecord(session, {
        id: String(startedAt.current),
        startedAtMs: startedAt.current,
        target: latest.current.options.target,
      });
      if (made !== null) latest.current.options.onRecord(made);
      return made;
    },
    [latest],
  );

  const finish = useCallback(
    (session: EarSession) => {
      silence();
      const made = record(session);
      const summary = made === null ? null : earSummary(session);
      setState((now) => ({ ...now, phase: 'idle', summary }));
      scheduleOnUI(retune, 0);
    },
    [silence, record, retune],
  );

  const answer = useCallback(
    (gripCents: number) => {
      const now = latest.current.state;
      if (now.phase !== 'listening') return;
      silence();
      const session = answerEar(
        now.session,
        missOf(now.offsetCents, gripCents),
      );
      const { haptics } = latest.current.options;
      if (session.last?.inBand === true) haptics.confirm();
      else haptics.reject();
      setState({
        ...now,
        phase: 'result',
        session,
        tightened: session.band !== now.session.band,
      });
      if (isEarSessionDone(session)) finish(session);
    },
    [latest, silence, finish],
  );

  const check = useCallback(() => {
    answer(grip.value);
  }, [answer, grip]);

  const start = useCallback(() => {
    if (starting.current || latest.current.state.phase !== 'idle') return;
    const chosen = latest.current.options;
    const { drone } = chosen;
    if (!drone.installed) return;
    starting.current = true;
    const startedDrone = !drone.on;
    if (startedDrone) drone.play();
    void (async () => {
      try {
        await tone.setNote(note, chosen.target.rootMidi);
        await tone.setInterval(note, chosen.target.intervalIndex);
        const session = startEarSession(
          chosen.settings.startBand,
          chosen.settings.limit,
        );
        const offsetCents = detuneOffset(session.band, Math.random);
        startedAt.current = Date.now();
        if (!(await sound(offsetCents))) {
          silence();
          if (startedDrone) drone.stop();
          setState({ ...idleState(chosen.settings), startFailed: true });
          return;
        }
        setState({
          phase: 'listening',
          session,
          offsetCents,
          tightened: false,
          summary: null,
          startFailed: false,
        });
      } finally {
        starting.current = false;
      }
    })();
  }, [latest, tone, note, sound, silence]);

  const next = useCallback(() => {
    const now = latest.current.state;
    if (now.phase !== 'result') return;
    const offsetCents = detuneOffset(now.session.band, Math.random);
    void sound(offsetCents).then((ok) => {
      const after = latest.current.state;
      if (after.phase !== 'result') {
        if (after.phase === 'idle') silence();
        return;
      }
      if (ok) setState({ ...after, phase: 'listening', offsetCents });
    });
  }, [latest, sound, silence]);

  const stop = useCallback(() => {
    const now = latest.current.state;
    if (now.session.answered > 0) {
      finish(now.session);
      return;
    }
    silence();
    setState(idleState(latest.current.options.settings));
    scheduleOnUI(retune, 0);
  }, [latest, finish, silence, retune]);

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
      if (!event.canceled && dragging.value === DRAGGING)
        scheduleOnRN(answer, grip.value);
    },
  });

  useEffect(
    () => () => {
      const now = latest.current.state;
      if (now.phase !== 'idle') record(now.session);
      void tone.stop(note);
    },
    [latest, record, tone, note],
  );

  return {
    state,
    grip,
    dragging,
    stripWidth,
    drag,
    start,
    check,
    next,
    stop,
    nudge,
    closeSummary,
  };
}
