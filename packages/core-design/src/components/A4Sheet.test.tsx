import { type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { A4Sheet } from './A4Sheet.tsx';

type Props = Record<string, unknown> & { readonly children?: ReactNode };

const seen = vi.hoisted(() => ({
  sheet: null as Props | null,
  step: null as Props | null,
  reset: null as Props | null,
}));

vi.mock('./Sheet.tsx', async () => {
  const { createElement: h } = await import('react');
  return {
    Sheet: (props: Props) => {
      seen.sheet = props;
      return h('section', null, props.children);
    },
  };
});
vi.mock('./StepControl.tsx', () => ({
  StepControl: (props: Props) => {
    seen.step = props;
    return null;
  },
}));
vi.mock('./Button.tsx', () => ({
  Button: (props: Props) => {
    seen.reset = props;
    return null;
  },
}));

const RANGE = { min: 415, max: 466, default: 440 };
const SHARP = 442;
const onChange = vi.fn();

function render(hz: number, hintDetail?: string) {
  renderToStaticMarkup(
    <A4Sheet
      visible
      hz={hz}
      range={RANGE}
      bottomInset={0}
      onChange={onChange}
      onDismiss={vi.fn()}
      {...(hintDetail === undefined ? {} : { hintDetail })}
    />,
  );
}

beforeEach(() => {
  onChange.mockClear();
});

describe('A4Sheet', () => {
  it('titles the sheet and names the range', () => {
    render(SHARP);
    expect(seen.sheet?.title).toBe('A4 reference');
    expect(seen.sheet?.hint).toBe('415–466 Hz');
    expect(seen.step?.value).toBe('442 Hz');
  });

  it('adds a detail line to the range when given one', () => {
    render(SHARP, 'also sets the Tuner');
    expect(seen.sheet?.hint).toBe('415–466 Hz · also sets the Tuner');
  });

  it('steps in whole hertz, held to the range', () => {
    render(RANGE.max);
    (seen.step?.onStep as (delta: number) => void)(1);
    expect(onChange).toHaveBeenCalledExactlyOnceWith(RANGE.max);
  });

  it('resets to the default, and is off at the default', () => {
    render(SHARP);
    expect(seen.reset?.label).toBe('Reset to 440 Hz');
    expect(seen.reset?.disabled).toBe(false);
    (seen.reset?.onPress as () => void)();
    expect(onChange).toHaveBeenCalledExactlyOnceWith(RANGE.default);
    render(RANGE.default);
    expect(seen.reset?.disabled).toBe(true);
  });
});
