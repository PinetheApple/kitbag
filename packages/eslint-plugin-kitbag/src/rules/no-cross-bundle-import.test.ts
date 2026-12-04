import { RuleTester } from '@typescript-eslint/rule-tester';

import { noCrossBundleImport } from './no-cross-bundle-import.ts';

const ruleTester = new RuleTester();

const SRC = '/repo/packages/core-state/src';
const PLAY_ALONG = `${SRC}/playAlong/store.ts`;
const STEM_DECK = `${SRC}/stemDeck/store.ts`;
const METRONOME = `${SRC}/metronome/store.ts`;
const A4 = `${SRC}/a4/store.ts`;
const TUNER = `${SRC}/tuner/store.ts`;
const ROOT_FILE = `${SRC}/pure.ts`;
const TOOL = '/repo/packages/tool-sync/src/screen.ts';

ruleTester.run('no-cross-bundle-import', noCrossBundleImport, {
  valid: [
    {
      code: "import { sameSong } from '../tempoLadder/store.ts';",
      filename: PLAY_ALONG,
    },
    {
      code: "import { sessions } from '../mediaSessions/store';",
      filename: PLAY_ALONG,
    },
    {
      code: "import { lanes } from '../stemPlayer/lanes';",
      filename: STEM_DECK,
    },
    { code: "import { a4 } from '../a4/store';", filename: TUNER },
    { code: "import { pitch } from './pitch';", filename: TUNER },
    {
      code: "import { songGrid } from '../songPlayer/songGrid';",
      filename: METRONOME,
    },
    { code: "import { create } from 'zustand';", filename: METRONOME },
    { code: "import { lock } from '../playAlong/store';", filename: TOOL },
  ],
  invalid: [
    {
      code: "import { lock } from '../playAlong/store';",
      filename: STEM_DECK,
      errors: [{ messageId: 'bundleImportsBundle' }],
    },
    {
      code: "import { lanes } from '../stemDeck/lanes';",
      filename: `${SRC}/tempoLadder/store.ts`,
      errors: [{ messageId: 'bundleImportsBundle' }],
    },
    {
      code: "import { tuning } from '../tuner/tuning';",
      filename: A4,
      errors: [{ messageId: 'coreImportsBundle' }],
    },
    {
      code: "import type { Deck } from '../stemDeck/store.ts';",
      filename: METRONOME,
      errors: [{ messageId: 'coreImportsBundle' }],
    },
    {
      code: "export { lock } from '../playAlong/store';",
      filename: METRONOME,
      errors: [{ messageId: 'coreImportsBundle' }],
    },
    {
      code: "export * from './tuner/store';",
      filename: ROOT_FILE,
      errors: [{ messageId: 'coreImportsBundle' }],
    },
    {
      code: "const deck = import('../stemDeck/store');",
      filename: METRONOME,
      errors: [{ messageId: 'coreImportsBundle' }],
    },
    {
      code: "import { sessions } from '../mediaSessions';",
      filename: TUNER,
      errors: [{ messageId: 'bundleImportsBundle' }],
    },
  ],
});
