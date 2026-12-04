import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Pressable,
  Text,
  View,
  type StyleProp,
  type TextStyle,
} from 'react-native';

import type { IconName } from '../icons.ts';
import {
  homeTile,
  iconSizes,
  inset,
  lineRatio,
  opacity,
  radius,
  rowLineHeight,
  size,
  space,
  textRoles,
} from '../roles.ts';
import { rowLabel } from '../rowLabel.ts';
import { textStyle } from '../textStyle.ts';
import {
  cappedTitleStyle,
  sharedTitleSize,
  type TitleFits,
} from '../tileTitle.ts';
import { createThemedStyles } from '../ThemeProvider.tsx';
import { packTileRows, type ToolTileSize } from '../toolGrid.ts';
import { radii } from '../tokens.ts';
import { useOneLineFit } from '../useOneLineFit.tsx';
import { InlineIcon } from './IconGlyph.tsx';
import { LinearProgress } from './LinearProgress.tsx';

// An upcoming tool is shown but cannot open: there is nothing behind it yet.
export type ToolStatus = 'ready' | 'upcoming' | 'absent';

const TILE_TITLE_FLOOR = textRoles.tileTitle.size * homeTile.titleMinScale;

const useStyles = createThemedStyles((theme) => ({
  grid: {
    gap: space.rowGap,
  },
  gridRow: {
    flexDirection: 'row',
    gap: space.rowGap,
  },
  gridCell: {
    flex: 1,
  },
  tile: {
    flex: 1,
    minHeight: homeTile.minHeight,
    gap: homeTile.gap,
    padding: space.cardPadding,
    borderRadius: radii.tile,
    borderWidth: size.stroke,
    borderColor: theme.color.line,
    backgroundColor: theme.color.surface1,
  },
  tileGlyph: {
    color: theme.color.text,
    fontSize: iconSizes.toolTile,
  },
  tileTitleBox: {
    marginTop: 'auto',
  },
  tileTitle: {
    ...textStyle(textRoles.tileTitle),
    color: theme.color.text,
  },
  tileSubtext: {
    ...textStyle(textRoles.tileSubtext),
    lineHeight: textRoles.tileSubtext.size * lineRatio.compactBody,
    color: theme.color.text2,
  },
  muted: {
    opacity: opacity.upcoming,
  },
  absentSubtext: {
    color: theme.color.amberInk,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.rowGap,
    padding: space.cardPadding,
    borderRadius: radii.card,
    borderWidth: size.stroke,
    borderColor: theme.color.line,
    backgroundColor: theme.color.surface1,
  },
  rowActive: {
    borderColor: theme.color.accentDim,
    backgroundColor: theme.activeCardFill,
  },
  rowIcon: {
    width: size.toolIcon,
    height: size.toolIcon,
    borderRadius: radius.toolIcon,
    borderWidth: size.stroke,
    borderColor: theme.color.line,
    backgroundColor: theme.color.surface2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowIconGlyph: {
    color: theme.color.text,
    fontSize: iconSizes.tile,
  },
  rowBody: {
    flex: 1,
    minWidth: 0,
  },
  rowTitle: {
    ...textStyle(textRoles.rowTitle),
    lineHeight: rowLineHeight.title,
    color: theme.color.text,
  },
  rowSubtitle: {
    ...textStyle(textRoles.rowSubtitle),
    lineHeight: rowLineHeight.subtitle,
    color: theme.color.text2,
  },
  chevron: {
    color: theme.color.text2,
    fontSize: iconSizes.action,
  },
  play: {
    paddingVertical: inset.compactButtonV,
    paddingHorizontal: inset.compactButtonH,
    borderRadius: radius.button,
    backgroundColor: theme.color.accent,
  },
  playGlyph: {
    color: theme.color.onAccent,
    fontSize: iconSizes.control,
  },
}));

interface GlyphProps {
  readonly name: IconName;
  readonly style: StyleProp<TextStyle>;
}

function Glyph({ name, style }: GlyphProps) {
  return <InlineIcon name={name} style={style} />;
}

export interface ToolTileProps {
  readonly icon: IconName;
  readonly title: string;
  readonly subtext?: string | undefined;
  readonly status: ToolStatus;
  readonly onPress?: (() => void) | undefined;
  readonly onLongPress?: (() => void) | undefined;
  readonly titleSizeCap?: number | undefined;
  readonly onTitleFit?: ((size: number) => void) | undefined;
  readonly progressPercent?: number | null | undefined;
}

export function ToolTile({
  icon,
  title,
  subtext,
  status,
  onPress,
  onLongPress,
  titleSizeCap,
  onTitleFit,
  progressPercent,
}: ToolTileProps) {
  const styles = useStyles();
  const titleFit = useOneLineFit({
    text: title,
    role: textRoles.tileTitle,
    floor: TILE_TITLE_FLOOR,
    style: styles.tileTitle,
  });
  const fitted = titleFit.style.fontSize;
  useEffect(() => {
    if (fitted !== undefined) onTitleFit?.(fitted);
  }, [fitted, onTitleFit]);
  const titleStyle =
    onTitleFit === undefined
      ? titleFit.style
      : cappedTitleStyle(titleFit.style, titleSizeCap);
  const upcoming = status === 'upcoming';
  const absent = status === 'absent';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={rowLabel(title, subtext)}
      accessibilityState={{ disabled: upcoming }}
      disabled={upcoming}
      onPress={onPress}
      onLongPress={onLongPress}
      style={[styles.tile, upcoming && styles.muted]}
    >
      <Glyph name={icon} style={[styles.tileGlyph, absent && styles.muted]} />
      <View
        style={[styles.tileTitleBox, absent && styles.muted]}
        onLayout={titleFit.onAvailableLayout}
      >
        {titleFit.measurer}
        <Text
          style={[styles.tileTitle, titleStyle]}
          numberOfLines={1}
          ellipsizeMode="tail"
        >
          {title}
        </Text>
      </View>
      {subtext === undefined ? null : (
        <Text style={[styles.tileSubtext, absent && styles.absentSubtext]}>
          {subtext}
        </Text>
      )}
      {progressPercent === undefined ? null : (
        <LinearProgress percent={progressPercent} accessibilityLabel={title} />
      )}
    </Pressable>
  );
}

export interface ToolGridItem extends ToolTileProps {
  readonly id: string;
  readonly size: ToolTileSize;
}

export interface ToolGridProps {
  readonly tiles: readonly ToolGridItem[];
}

interface GridTileProps {
  readonly tile: ToolGridItem;
  readonly titleSizeCap: number | undefined;
  readonly onTitleFit: (id: string, size: number) => void;
}

function GridTile({ tile, titleSizeCap, onTitleFit }: GridTileProps) {
  const { id } = tile;
  const reportFit = useCallback(
    (size: number) => {
      onTitleFit(id, size);
    },
    [id, onTitleFit],
  );
  return (
    <ToolTile
      icon={tile.icon}
      title={tile.title}
      subtext={tile.subtext}
      status={tile.status}
      onPress={tile.onPress}
      onLongPress={tile.onLongPress}
      progressPercent={tile.progressPercent}
      titleSizeCap={titleSizeCap}
      onTitleFit={reportFit}
    />
  );
}

export function ToolGrid({ tiles }: ToolGridProps) {
  const styles = useStyles();
  const [fits, setFits] = useState<TitleFits>({});
  const recordFit = useCallback((id: string, size: number) => {
    setFits((current) =>
      current[id] === size ? current : { ...current, [id]: size },
    );
  }, []);
  const titleSizeCap = useMemo(
    () =>
      sharedTitleSize(
        fits,
        tiles.map((tile) => tile.id),
      ),
    [fits, tiles],
  );
  return (
    <View style={styles.grid}>
      {packTileRows(tiles).map((row) => (
        <View key={row.map((t) => t.id).join('|')} style={styles.gridRow}>
          {row.map((tile) => (
            <View key={tile.id} style={styles.gridCell}>
              <GridTile
                tile={tile}
                titleSizeCap={titleSizeCap}
                onTitleFit={recordFit}
              />
            </View>
          ))}
          {row.length === 1 && row[0]?.size === '1x1' ? (
            <View style={styles.gridCell} />
          ) : null}
        </View>
      ))}
    </View>
  );
}

export interface ToolRowProps {
  readonly icon: IconName;
  readonly title: string;
  readonly subtitle?: string | undefined;
  readonly status: ToolStatus;
  readonly onPress?: (() => void) | undefined;
  // `resume` draws the accent card with a play key: the Continue card.
  readonly variant?: 'link' | 'resume';
}

export function ToolRow({
  icon,
  title,
  subtitle,
  status,
  onPress,
  variant = 'link',
}: ToolRowProps) {
  const styles = useStyles();
  const upcoming = status === 'upcoming';
  const resume = variant === 'resume';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={rowLabel(title, subtitle)}
      accessibilityState={{ disabled: upcoming }}
      disabled={upcoming}
      onPress={onPress}
      style={[styles.row, resume && styles.rowActive, upcoming && styles.muted]}
    >
      <View style={styles.rowIcon}>
        <Glyph name={icon} style={styles.rowIconGlyph} />
      </View>
      <View style={styles.rowBody}>
        <Text style={styles.rowTitle}>{title}</Text>
        {subtitle === undefined ? null : (
          <Text style={styles.rowSubtitle}>{subtitle}</Text>
        )}
      </View>
      {resume ? (
        <View style={styles.play}>
          <Glyph name="play" style={styles.playGlyph} />
        </View>
      ) : (
        <Glyph name="forward" style={styles.chevron} />
      )}
    </Pressable>
  );
}
