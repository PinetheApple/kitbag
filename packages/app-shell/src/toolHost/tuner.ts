import {
  getKitbagCommands,
  KB_RESULT,
  KB_TUNER_INSTRUMENT,
  KB_TUNER_NO_NOTE,
  readTunerCanHear,
  readTunerCents,
  readTunerMeasuredNote,
  readTunerTargetNote,
} from '@kitbag/core-native';
import type { ToolTuner } from '@kitbag/core-plugin-api';
import {
  busyRetryDelay,
  createCommandQueue,
  getTunerRuntime,
  sendWithBusyRetry,
} from '@kitbag/core-state';

const ONE_NOTE_INSTRUMENT = KB_TUNER_INSTRUMENT.KB_TUNER_INSTRUMENT_OTHER;
const ONLY_STRING = 0;
const MIC_DENIED = KB_RESULT.KB_ERROR_DEVICE_INIT_FAILED;

const queue = createCommandQueue();

function retried(send: () => Promise<number>): Promise<number> {
  return sendWithBusyRetry(send, busyRetryDelay);
}

async function targetNote(midiNote: number): Promise<number> {
  const tuning = await retried(() =>
    getKitbagCommands().tunerSetTuning(ONE_NOTE_INSTRUMENT, [midiNote]),
  );
  if (tuning !== KB_RESULT.KB_OK) return tuning;
  return retried(() => getKitbagCommands().tunerSetTargetString(ONLY_STRING));
}

async function micGranted(): Promise<boolean> {
  try {
    return (await getTunerRuntime().micPermission.request()) === 'granted';
  } catch {
    return false;
  }
}

async function start(): Promise<number> {
  if (!(await micGranted())) return MIC_DENIED;
  return getKitbagCommands().tunerStart();
}

export const tuner: ToolTuner = {
  start: () => queue.run(start),
  stop: () =>
    queue.run(() => {
      getKitbagCommands().tunerStop();
      return Promise.resolve();
    }),
  setChromatic: () =>
    queue.run(() => retried(() => getKitbagCommands().tunerSetChromatic())),
  setTargetNote: (midiNote) => queue.run(() => targetNote(midiNote)),
  reads: {
    cents: readTunerCents,
    measuredNote: readTunerMeasuredNote,
    targetNote: readTunerTargetNote,
    canHear: readTunerCanHear,
  },
  noNote: KB_TUNER_NO_NOTE,
  micDenied: MIC_DENIED,
};
