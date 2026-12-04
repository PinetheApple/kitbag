import { useToolSubtextCache } from '@kitbag/core-state';

import { useCompiledTools } from '@/tools/compiledToolsContext';

export interface LiveText {
  readonly tile: string;
  readonly resume: string;
}

export function useToolSubtexts(): Readonly<Record<string, LiveText>> {
  const text: Record<string, LiveText> = {};
  for (const [id, subtext] of Object.entries(
    useToolSubtextCache((s) => s.subtexts),
  ))
    text[id] = { tile: subtext, resume: subtext };
  for (const tool of useCompiledTools().registered) {
    const subtext = tool.useHomeSubtext?.();
    if (subtext !== undefined)
      text[tool.id] = { tile: subtext, resume: subtext };
  }
  return text;
}
