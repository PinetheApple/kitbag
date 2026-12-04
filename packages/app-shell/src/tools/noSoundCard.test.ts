import { NO_SOUND_CARD } from '@kitbag/tool-intonation/src/screen/singText.ts';
import {
  NO_SOUND_LABEL,
  NO_SOUND_TEXT,
} from '@kitbag/tool-tuner/src/logic/hints.ts';
import { expect, it } from 'vitest';

it("keeps the trainer's no-sound card in the Tuner's words", () => {
  expect(NO_SOUND_CARD).toEqual({ label: NO_SOUND_LABEL, text: NO_SOUND_TEXT });
});
