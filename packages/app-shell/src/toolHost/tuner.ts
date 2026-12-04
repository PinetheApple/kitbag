import {
  getKitbagCommands,
  KB_RESULT,
  KB_TUNER_NO_NOTE,
  readTunerCanHear,
  readTunerCents,
  readTunerMeasuredNote,
  readTunerNoSound,
  readTunerTargetNote,
} from '@kitbag/core-native';
import type { ToolTuner } from '@kitbag/core-plugin-api';
import {
  busyRetryDelay,
  createCommandQueue,
  getTunerRuntime,
  sendWithBusyRetry,
} from '@kitbag/core-state';

const MIC_DENIED = KB_RESULT.KB_ERROR_DEVICE_INIT_FAILED;

const queue = createCommandQueue();

function retried(send: () => Promise<number>): Promise<number> {
  return sendWithBusyRetry(send, busyRetryDelay);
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
  setTargetNote: (midiNote) =>
    queue.run(() =>
      retried(() => getKitbagCommands().tunerSetTargetNote(midiNote)),
    ),
  reads: {
    cents: readTunerCents,
    measuredNote: readTunerMeasuredNote,
    targetNote: readTunerTargetNote,
    canHear: readTunerCanHear,
    noSound: readTunerNoSound,
  },
  noNote: KB_TUNER_NO_NOTE,
  micDenied: MIC_DENIED,
};
