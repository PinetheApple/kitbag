import { KB_TOOL_REJECTION } from '@kitbag/core-native';
import { describe, expect, it } from 'vitest';

import {
  BUILT,
  catalogue,
  manifest,
  tool,
  UNLISTED,
} from './catalogue.test-helper.ts';
import {
  dependentsOf,
  installWithRequirementsBytes,
  missingRequirements,
  unavailableRequirements,
} from './catalogue.ts';

describe('tool requirements', () => {
  const NEEDS = [
    'metronome',
    'drone',
    'chords',
    UNLISTED,
    'delisted',
    'broken',
  ];
  const needy = { ...tool('looper'), sizeBytes: 5000, requires: NEEDS };
  const REQUIRED = catalogue([
    needy,
    tool('drone', '1.0.2'),
    { ...tool('chords'), sizeBytes: 700 },
    { ...tool('delisted'), version: null },
    {
      ...tool('broken', '1.0.0'),
      sizeBytes: 300,
      installedProblem: KB_TOOL_REJECTION.manifest,
    },
  ]);

  it('is missing when neither built in nor installed, in the order required', () => {
    expect(missingRequirements(REQUIRED, needy, BUILT)).toEqual([
      'chords',
      UNLISTED,
      'delisted',
      'broken',
    ]);
  });

  it('is unavailable when missing and not listed in the index', () => {
    expect(unavailableRequirements(REQUIRED, needy, BUILT)).toEqual([
      UNLISTED,
      'delisted',
    ]);
  });

  it('is nothing for a tool that requires nothing', () => {
    expect(missingRequirements(REQUIRED, tool('chords'), BUILT)).toEqual([]);
  });

  it('adds the download size of each missing requirement to the tool', () => {
    expect(installWithRequirementsBytes(REQUIRED, needy, BUILT)).toBe(
      5000 + 700 + 300,
    );
  });

  it('counts as dependents only installed tools whose manifest requires it', () => {
    const requiresDrone = manifest({ requires: ['drone'] });
    const dependents = catalogue([
      { ...tool('looper', '1.0.0'), installedManifest: requiresDrone },
      { ...tool('listed'), requires: ['drone'] },
      {
        ...tool('broken', '1.0.0'),
        installedManifest: requiresDrone,
        installedProblem: KB_TOOL_REJECTION.manifest,
      },
      { ...tool('other', '1.0.0'), installedManifest: manifest() },
    ]);
    expect(dependentsOf(dependents, 'drone').map((t) => t.toolId)).toEqual([
      'looper',
    ]);
  });

  describe('of requirements', () => {
    const looper = { ...tool('looper'), requires: ['chords'] };

    function chordsRequiring(...requires: string[]) {
      return catalogue([
        looper,
        { ...tool('chords'), sizeBytes: 700, requires },
        tool('drone', '1.0.2'),
        { ...tool('reverb'), sizeBytes: 300 },
        { ...tool('echo'), requires: ['chords'] },
      ]);
    }

    it('are missing too, each before the tool that requires it', () => {
      const required = chordsRequiring('drone', 'reverb');
      expect(missingRequirements(required, looper, BUILT)).toEqual([
        'reverb',
        'chords',
      ]);
      expect(installWithRequirementsBytes(required, looper, BUILT)).toBe(
        1000 + 300 + 700,
      );
    });

    it('make the tool unavailable when one is not in the index', () => {
      const required = chordsRequiring(UNLISTED);
      expect(unavailableRequirements(required, looper, BUILT)).toEqual([
        UNLISTED,
      ]);
    });

    it.each([
      ['the tool itself', 'looper'],
      ['another requirement', 'echo'],
    ])('make the tool unavailable when they lead back to %s', (_, back) => {
      const required = chordsRequiring(back);
      expect(unavailableRequirements(required, looper, BUILT)).not.toEqual([]);
    });
  });
});
