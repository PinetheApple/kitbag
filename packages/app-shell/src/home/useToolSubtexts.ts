import { useToolSubtextCache } from '@kitbag/core-state';

import { useCompiledTools } from '@/tools/compiledToolsContext';

export interface LiveText {
  readonly tile: string;
  readonly resume: string;
}

export function useToolSubtexts(): Readonly<Record<string, LiveText>> {
  const cached = useToolSubtextCache((s) => s.subtexts);
  const compiled = useCompiledTools().registered;
  const text: Record<string, LiveText> = {};
  for (const [id, subtext] of Object.entries(cached))
    if (!compiled.some((tool) => tool.id === id))
      text[id] = { tile: subtext, resume: subtext };
  for (const tool of compiled) {
    const subtext = tool.useHomeSubtext?.();
    if (subtext !== undefined)
      text[tool.id] = { tile: subtext, resume: subtext };
  }
  return text;
}
