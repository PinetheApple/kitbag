import type { ReactNode } from 'react';
import type { StyleProp, TextStyle } from 'react-native';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

import { ellipsisPaintSize } from '../oneLineFit.ts';
import { opacity, rowLineHeight, textRoles } from '../roles.ts';
import { themes } from '../theme.ts';
import { ThemeProvider } from '../ThemeProvider.tsx';
import { dataNodes } from './dataNodes.test-helper.ts';

interface HostProps {
  readonly style?: unknown;
  readonly numberOfLines?: number;
  readonly children?: ReactNode;
}

const screen = vi.hoisted(() => ({ fontScale: 1 }));

vi.mock('react-native', async (importOriginal) => {
  const rn = await importOriginal<typeof import('react-native')>();
  return {
    ...rn,
    View: ({ children }: HostProps) => <div>{children}</div>,
    Text: ({ style, numberOfLines, children }: HostProps) => (
      <div
        data-node={JSON.stringify({
          lines: numberOfLines,
          style: rn.StyleSheet.flatten(style as StyleProp<TextStyle>),
        })}
      >
        {children}
      </div>
    ),
    useWindowDimensions: () => ({ fontScale: screen.fontScale }),
  };
});

vi.mock('./IconGlyph.tsx', () => ({ IconGlyph: () => null }));

const { RowText } = await import('./ListRow.tsx');
const { PlainListRow } = await import('./PlainListRow.tsx');

const noop = () => undefined;

function textNodes(fontScale: number, bodyLines = false) {
  screen.fontScale = fontScale;
  const markup = renderToStaticMarkup(
    <ThemeProvider mode="dark">
      <RowText title="Title" subtitle="Subtitle" bodyLines={bodyLines} />
    </ThemeProvider>,
  );
  return dataNodes(markup);
}

describe('RowText', () => {
  it('draws each line as one Text at the default scale', () => {
    const [title, subtitle, ...rest] = textNodes(1);
    expect(rest).toEqual([]);
    expect(title?.lines).toBe(1);
    expect(title?.style?.fontSize).toBe(textRoles.rowTitle.size);
    expect(subtitle?.lines).toBe(1);
    expect(subtitle?.style?.fontSize).toBe(textRoles.rowSubtitle.size);
  });

  it('reserves the ellipsis on both lines above the default scale', () => {
    const [titleView, title, subtitleView, subtitle] = textNodes(2);
    expect(titleView?.lines).toBe(1);
    expect(titleView?.style?.fontSize).toBe(
      ellipsisPaintSize(textRoles.rowTitle.size, 2),
    );
    expect(title?.style?.fontSize).toBe(textRoles.rowTitle.size);
    expect(subtitleView?.lines).toBe(1);
    expect(subtitleView?.style?.fontSize).toBe(
      ellipsisPaintSize(textRoles.rowSubtitle.size, 2),
    );
    expect(subtitle?.style?.fontSize).toBe(textRoles.rowSubtitle.size);
  });

  it('draws a toned subtitle in that tone’s ink', () => {
    screen.fontScale = 1;
    const markup = renderToStaticMarkup(
      <ThemeProvider mode="dark">
        <RowText title="Title" subtitle="Subtitle" subtitleTone="warning" />
      </ThemeProvider>,
    );
    const [, subtitle] = dataNodes(markup);
    expect(subtitle?.style?.color).toBe(themes.dark.feedback.warning.ink);
  });

  it('keeps the body line heights on the drawn text', () => {
    const [, title, , subtitle] = textNodes(2, true);
    expect(title?.style?.lineHeight).toBe(rowLineHeight.title);
    expect(subtitle?.style?.lineHeight).toBe(rowLineHeight.subtitle);
  });
});

describe('a row whose tool needs installing', () => {
  const render = (row: ReactNode) => {
    screen.fontScale = 1;
    return dataNodes(
      renderToStaticMarkup(<ThemeProvider mode="dark">{row}</ThemeProvider>),
    );
  };

  it('dims the title and draws the subtitle in warning ink', () => {
    const [title, subtitle] = render(
      <RowText title="Hum" subtitle="Install Songs to play" needsInstall />,
    );
    expect(title?.style?.opacity).toBe(opacity.upcoming);
    expect(subtitle?.style?.color).toBe(themes.dark.feedback.warning.ink);
  });

  it('keeps the plain look otherwise', () => {
    const [title, subtitle] = render(
      <RowText title="Hum" subtitle="Songs · 3:20" />,
    );
    expect(title?.style?.opacity).toBeUndefined();
    expect(subtitle?.style?.color).toBe(themes.dark.color.text2);
  });

  it('passes the look through a plain list row', () => {
    const [title, subtitle] = render(
      <PlainListRow
        title="Hum"
        subtitle="Install Songs to play"
        needsInstall
        accessibilityLabel="Hum"
        onPress={noop}
      />,
    );
    expect(title?.style?.opacity).toBe(opacity.upcoming);
    expect(subtitle?.style?.color).toBe(themes.dark.feedback.warning.ink);
  });
});
