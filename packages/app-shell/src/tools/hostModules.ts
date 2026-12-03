import * as CoreDesign from '@kitbag/core-design';
import * as CoreTheory from '@kitbag/core-theory';
import type {
  CuratedReactNativeName,
  HostModuleImport,
} from '@kitbag/core-plugin-api';
import * as React from 'react';
import * as JsxRuntime from 'react/jsx-runtime';
import {
  FlatList,
  Image,
  Platform,
  Pressable,
  ScrollView,
  SectionList,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import * as GestureHandler from 'react-native-gesture-handler';
import * as Reanimated from 'react-native-reanimated';
import * as Svg from 'react-native-svg';
import * as Worklets from 'react-native-worklets';

const curatedReactNative = Object.freeze({
  View,
  Text,
  ScrollView,
  Image,
  Pressable,
  FlatList,
  SectionList,
  StyleSheet,
  useWindowDimensions,
  Platform,
} satisfies Readonly<Record<CuratedReactNativeName, unknown>>);

const HOST_MODULES: Readonly<Record<HostModuleImport, unknown>> = {
  react: React,
  'react/jsx-runtime': JsxRuntime,
  'react-native': curatedReactNative,
  'react-native-reanimated': Reanimated,
  'react-native-worklets': Worklets,
  'react-native-gesture-handler': GestureHandler,
  'react-native-svg': Svg,
  '@kitbag/core-design': CoreDesign,
  '@kitbag/core-theory': CoreTheory,
};

function isHostModule(specifier: string): specifier is HostModuleImport {
  return Object.hasOwn(HOST_MODULES, specifier);
}

export function hostModule(specifier: string): unknown {
  if (!isHostModule(specifier)) {
    throw new Error(`${specifier} is not a module the host gives tools`);
  }
  return HOST_MODULES[specifier];
}
