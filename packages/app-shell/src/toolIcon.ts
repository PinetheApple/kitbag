import { iconGlyphs, type IconName } from '@kitbag/core-design';

const FALLBACK_ICON: IconName = 'moreTools';

export function toolIcon(icon: string | null): IconName {
  return icon !== null && icon in iconGlyphs
    ? (icon as IconName)
    : FALLBACK_ICON;
}
