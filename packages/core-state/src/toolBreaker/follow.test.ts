import { KB_TOOL_INSTALL_STAGE } from '@kitbag/core-native';
import { describe, expect, it } from 'vitest';

import { createToolInstallStore, type ToolJob } from '../tools/installStore.ts';
import { createToolSwitchesStore } from '../tools/store.ts';
import { followToolBreakerResets } from './follow.ts';
import { createToolBreakerStore, TOOL_STRIKES_TO_STOP } from './store.ts';

const ID = 'drone';

const JOB: ToolJob = {
  stage: KB_TOOL_INSTALL_STAGE.checking,
  receivedBytes: 0,
  totalBytes: 0,
  failure: null,
  neededBytes: 0,
  freeBytes: 0,
};

function setup() {
  const breaker = createToolBreakerStore({
    startState: () => Promise.resolve({ diedLoading: [], stopped: [] }),
    forgetDeaths: () => undefined,
  });
  const tools = createToolSwitchesStore();
  const install = createToolInstallStore();
  followToolBreakerResets(breaker, tools, install);
  for (let i = 0; i < TOOL_STRIKES_TO_STOP; i += 1)
    breaker.getState().strike(ID);
  return { breaker, tools, install };
}

describe('following switches and installs', () => {
  it('gives a stopped tool another try when it is switched on', () => {
    const { breaker, tools } = setup();
    tools.getState().setOff([ID]);
    expect(breaker.getState().stopped).toEqual([ID]);
    tools.getState().setOff([]);
    expect(breaker.getState().stopped).toEqual([]);
  });

  it('gives a stopped tool another try when a new build installs', () => {
    const { breaker, install } = setup();
    install.setState({ jobs: { [ID]: JOB } });
    expect(breaker.getState().stopped).toEqual([ID]);
    install.setState({
      jobs: { [ID]: { ...JOB, stage: KB_TOOL_INSTALL_STAGE.installed } },
    });
    expect(breaker.getState().stopped).toEqual([]);
  });

  it('leaves a stopped tool stopped when another is switched on', () => {
    const { breaker, tools } = setup();
    tools.getState().setOff(['chords']);
    tools.getState().setOff([]);
    expect(breaker.getState().stopped).toEqual([ID]);
  });
});
