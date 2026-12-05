import type { ToolRouteParams } from '@kitbag/core-plugin-api';
import { createContext } from 'react';

export const HOST_ROUTE_KEYS: readonly string[] = ['tool', 'path'];

export const ToolParamsContext = createContext<ToolRouteParams | null>(null);
