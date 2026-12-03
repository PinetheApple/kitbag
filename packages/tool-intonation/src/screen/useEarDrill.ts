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
import { useLatest } from './useLatest.ts';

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

export function useEarDrill(options: EarDrillOptions): EarDrill {
  const { tone, settings } = options;
  const { note } = tone.constants.voices;
  const bounds = tone.constants.detuneCentsBounds;
  const writeDetune = tone.writeDetune;
  const [state, setState] = useState(() => idleState(settings));
  const latest = useLatest({ state, options });
  const startedAt = useRef(0);
  const starting = useRef(false);
  const alive = useRef(true);
  const ownsDrone = useRef(false);
  const closed = useCallback(() => !alive.current, []);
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

  const releaseDrone = useCallback(() => {
    if (!ownsDrone.current) return;
    ownsDrone.current = false;
    latest.current.options.drone.stop();
  }, [latest]);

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
      releaseDrone();
      const made = record(session);
      const summary = made === null ? null : earSummary(session);
      setState((now) => ({ ...now, phase: 'idle', summary }));
      scheduleOnUI(retune, 0);
    },
    [silence, releaseDrone, record, retune],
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
    if (!drone.on) {
      ownsDrone.current = true;
      drone.play();
    }
    void (async () => {
      try {
        await tone.setNote(note, chosen.target.rootMidi);
        if (closed()) return;
        await tone.setInterval(note, chosen.target.intervalIndex);
        if (closed()) return;
        await tone.setVoicing(note, tone.constants.voicings.root);
        if (closed()) return;
        const session = startEarSession(
          chosen.settings.startBand,
          chosen.settings.limit,
        );
        const offsetCents = detuneOffset(session.band, Math.random);
        startedAt.current = Date.now();
        const ok = await sound(offsetCents);
        if (closed()) {
          silence();
          return;
        }
        if (!ok) {
          silence();
          releaseDrone();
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
  }, [latest, closed, tone, note, sound, silence, releaseDrone]);

  const next = useCallback(() => {
    const now = latest.current.state;
    if (now.phase !== 'result') return;
    const offsetCents = detuneOffset(now.session.band, Math.random);
    void sound(offsetCents).then((ok) => {
      if (!alive.current) {
        silence();
        return;
      }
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
    releaseDrone();
    setState(idleState(latest.current.options.settings));
    scheduleOnUI(retune, 0);
  }, [latest, finish, silence, releaseDrone, retune]);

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
      if (!event.canceled) scheduleOnRN(answer, grip.value);
    },
  });

  const close = useCallback(() => {
    alive.current = false;
    const now = latest.current.state;
    if (now.phase !== 'idle') record(now.session);
    void tone.stop(note);
    releaseDrone();
  }, [latest, record, tone, note, releaseDrone]);

  useEffect(() => {
    alive.current = true;
    return close;
  }, [close]);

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
