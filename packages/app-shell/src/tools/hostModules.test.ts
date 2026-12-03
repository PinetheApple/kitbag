import {
  CURATED_REACT_NATIVE,
  DOWNLOADABLE_IMPORTS,
  TOOL_TYPES_IMPORT,
} from '@kitbag/core-plugin-api';
import * as React from 'react';
import * as JsxRuntime from 'react/jsx-runtime';
import { describe, expect, it, vi } from 'vitest';

const reactNative = vi.hoisted(() => ({
  View: 'View',
  Text: 'Text',
  ScrollView: 'ScrollView',
  Image: 'Image',
  Pressable: 'Pressable',
  FlatList: 'FlatList',
  SectionList: 'SectionList',
  StyleSheet: { create: <T>(styles: T) => styles },
  useWindowDimensions: () => ({ width: 1, height: 1 }),
  Platform: { OS: 'android' },
  NativeModules: {},
  TurboModuleRegistry: {},
  DeviceEventEmitter: {},
  Linking: {},
}));
const leaves = vi.hoisted(() => ({
  reanimated: { name: 'reanimated' },
  worklets: { name: 'worklets' },
  gestures: { name: 'gestures' },
  svg: { name: 'svg' },
}));

vi.mock('react-native', () => reactNative);
vi.mock('react-native-reanimated', () => leaves.reanimated);
vi.mock('react-native-worklets', () => leaves.worklets);
vi.mock('react-native-gesture-handler', () => leaves.gestures);
vi.mock('react-native-svg', () => leaves.svg);

const CoreDesign = await import('@kitbag/core-design');
const CoreTheory = await import('@kitbag/core-theory');
const Reanimated = await import('react-native-reanimated');
const Worklets = await import('react-native-worklets');
const GestureHandler = await import('react-native-gesture-handler');
const Svg = await import('react-native-svg');
const { hostModule } = await import('./hostModules.ts');

const FORBIDDEN_REACT_NATIVE = [
  'NativeModules',
  'TurboModuleRegistry',
  'DeviceEventEmitter',
  'Linking',
];

describe('hostModule', () => {
  it('resolves exactly the downloadable imports, less the type-only one', () => {
    const resolved = DOWNLOADABLE_IMPORTS.filter((name) => {
      try {
        hostModule(name);
        return true;
      } catch {
        return false;
      }
    });
    expect(resolved).toEqual(
      DOWNLOADABLE_IMPORTS.filter((name) => name !== TOOL_TYPES_IMPORT),
    );
  });

  it("hands out the host's own copies", () => {
    expect(hostModule('react')).toBe(React);
    expect(hostModule('react/jsx-runtime')).toBe(JsxRuntime);
    expect(hostModule('@kitbag/core-design')).toBe(CoreDesign);
    expect(hostModule('@kitbag/core-theory')).toBe(CoreTheory);
    expect(hostModule('react-native-reanimated')).toBe(Reanimated);
    expect(hostModule('react-native-worklets')).toBe(Worklets);
    expect(hostModule('react-native-gesture-handler')).toBe(GestureHandler);
    expect(hostModule('react-native-svg')).toBe(Svg);
  });

  it('gives react-native as the curated set and nothing else', () => {
    const curated = hostModule('react-native') as Record<string, unknown>;
    expect(Object.keys(curated).sort()).toEqual(
      [...CURATED_REACT_NATIVE].sort(),
    );
    for (const name of CURATED_REACT_NATIVE)
      expect(curated[name]).toBe(reactNative[name]);
    for (const name of FORBIDDEN_REACT_NATIVE)
      expect(curated).not.toHaveProperty(name);
    expect(Object.isFrozen(curated)).toBe(true);
  });

  it.each([
    TOOL_TYPES_IMPORT,
    'expo-router',
    '@kitbag/core-native',
    '@kitbag/core-state',
    'react-native/Libraries/TurboModule/TurboModuleRegistry',
    '__proto__',
    'constructor',
    'toString',
    '',
  ])('throws on %j', (specifier) => {
    expect(() => hostModule(specifier)).toThrow(specifier);
  });
});
