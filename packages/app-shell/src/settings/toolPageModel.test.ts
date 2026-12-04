import {
  KB_TOOL_DOWNLOADS,
  KB_TOOL_INSTALL_STAGE,
  KB_TOOL_LIFECYCLE,
  KB_TOOL_REJECTION,
  type KB_TOOL_INSTALL_STAGE as Stage,
  type ToolCatalogueTool,
} from '@kitbag/core-native';
import {
  INSTALL_FAILURE,
  NO_TOOL_DATA,
  type ToolJob,
} from '@kitbag/core-state';
import { describe, expect, it } from 'vitest';

import { catalogue, catalogueTool } from './catalogueTool.test-helper.ts';
import {
  INSTALLED_CARD,
  NEED_STATE,
  needRows,
  PAGE_DOCK,
  toolPageModel,
} from './toolPageModel.ts';

const ON = KB_TOOL_DOWNLOADS.on;
const STAGE = KB_TOOL_INSTALL_STAGE;
const R = KB_TOOL_REJECTION;

const TOOL = catalogueTool('recorder', {
  name: 'Practice recorder',
  icon: 'mic',
  version: '0.9.0',
  sizeBytes: 1_600_000,
});
const INSTALLED: ToolCatalogueTool = {
  ...TOOL,
  installedVersion: '0.9.0',
  installedBytes: 4_100_000,
};
const BROKEN: ToolCatalogueTool = {
  ...TOOL,
  installedBytes: 4_100_000,
  installedProblem: R.signature,
};
const KEPT = { bytes: 38_000_000, items: 12 };

function job(stage: Stage, failure: ToolJob['failure'] = null): ToolJob {
  return {
    stage,
    receivedBytes: 0,
    totalBytes: 0,
    failure,
    neededBytes: 0,
    freeBytes: 0,
  };
}

describe('tool page frames', () => {
  it('offers Install for a tool not on the phone (3a)', () => {
    expect(toolPageModel(TOOL, undefined, ON, NO_TOOL_DATA)).toEqual({
      installed: false,
      card: null,
      dock: PAGE_DOCK.install,
      keptData: null,
      needs: [],
      requirement: null,
      dockJob: undefined,
      toInstall: [],
      installBytes: 1_600_000,
    });
  });

  it('still offers Install while downloads were never asked, for the opt-in to catch', () => {
    expect(
      toolPageModel(TOOL, undefined, KB_TOOL_DOWNLOADS.unasked, NO_TOOL_DATA)
        .dock,
    ).toBe(PAGE_DOCK.install);
  });

  it('offers to turn downloads on while they are off (7d)', () => {
    expect(
      toolPageModel(TOOL, undefined, KB_TOOL_DOWNLOADS.off, NO_TOOL_DATA).dock,
    ).toBe(PAGE_DOCK.optIn);
  });

  it.each([
    [STAGE.downloading, PAGE_DOCK.downloading],
    [STAGE.retrying, PAGE_DOCK.downloading],
    [STAGE.checking, PAGE_DOCK.checking],
    [STAGE.installing, PAGE_DOCK.installing],
  ])('shows %s as its progress dock (4a, 4b)', (stage, dock) => {
    const page = toolPageModel(TOOL, job(stage), ON, KEPT);
    expect(page).toMatchObject({ installed: false, card: null, dock });
    expect(page.keptData).toBeNull();
  });

  it('says installed and offers Done once the install ends (4c)', () => {
    expect(
      toolPageModel(TOOL, job(STAGE.installed), ON, NO_TOOL_DATA),
    ).toMatchObject({
      installed: true,
      card: INSTALLED_CARD,
      dock: PAGE_DOCK.done,
    });
  });

  it.each([
    [R.signature, INSTALL_FAILURE.check],
    [R.download, INSTALL_FAILURE.download],
    [R.noSpace, INSTALL_FAILURE.noSpace],
    [R.internal, INSTALL_FAILURE.generic],
  ])('shows a %s failure with Try again (4e, 4f, 4g)', (failure, card) => {
    expect(
      toolPageModel(TOOL, job(STAGE.failed, failure), ON, NO_TOOL_DATA),
    ).toMatchObject({ card, dock: PAGE_DOCK.retry });
  });

  it('keeps Install as the retry after an offline failure (7a)', () => {
    expect(
      toolPageModel(TOOL, job(STAGE.failed, R.offline), ON, NO_TOOL_DATA),
    ).toMatchObject({ card: INSTALL_FAILURE.offline, dock: PAGE_DOCK.install });
  });

  it('sends a downloads-off failure to the opt-in with no card', () => {
    expect(
      toolPageModel(
        TOOL,
        job(STAGE.failed, R.downloadsOff),
        KB_TOOL_DOWNLOADS.off,
        NO_TOOL_DATA,
      ),
    ).toMatchObject({ card: null, dock: PAGE_DOCK.optIn });
  });

  it('offers Install again once downloads are back on after a downloads-off failure', () => {
    expect(
      toolPageModel(TOOL, job(STAGE.failed, R.downloadsOff), ON, NO_TOOL_DATA),
    ).toMatchObject({ card: null, dock: PAGE_DOCK.install });
  });

  it('offers Remove for an installed tool (6a)', () => {
    expect(toolPageModel(INSTALLED, undefined, ON, KEPT)).toEqual({
      installed: true,
      card: null,
      dock: PAGE_DOCK.remove,
      keptData: null,
      needs: [],
      requirement: null,
      dockJob: undefined,
      toInstall: [],
      installBytes: 1_600_000,
    });
  });

  it('offers Reinstall and Remove for a broken install the index still lists', () => {
    expect(toolPageModel(BROKEN, undefined, ON, NO_TOOL_DATA)).toEqual({
      installed: false,
      card: null,
      dock: PAGE_DOCK.reinstall,
      keptData: null,
      needs: [],
      requirement: null,
      dockJob: undefined,
      toInstall: [],
      installBytes: 1_600_000,
    });
  });

  it('offers only Remove for a broken install the index does not list', () => {
    expect(
      toolPageModel({ ...BROKEN, version: null }, undefined, ON, NO_TOOL_DATA)
        .dock,
    ).toBe(PAGE_DOCK.remove);
  });

  it('keeps Reinstall and Remove after a reinstall fails offline', () => {
    expect(
      toolPageModel(BROKEN, job(STAGE.failed, R.offline), ON, NO_TOOL_DATA),
    ).toMatchObject({
      card: INSTALL_FAILURE.offline,
      dock: PAGE_DOCK.reinstall,
    });
  });

  it('shows no kept data for a broken install, whose data stays with it', () => {
    expect(toolPageModel(BROKEN, undefined, ON, KEPT).keptData).toBeNull();
  });

  it('offers only Remove for a tool paused by Kitbag, and no kept data', () => {
    const paused = {
      ...INSTALLED,
      lifecycle: KB_TOOL_LIFECYCLE.pausedByKitbag,
    };
    expect(toolPageModel(paused, undefined, ON, KEPT)).toEqual({
      installed: false,
      card: null,
      dock: PAGE_DOCK.remove,
      keptData: null,
      needs: [],
      requirement: null,
      dockJob: undefined,
      toInstall: [],
      installBytes: 1_600_000,
    });
  });

  it('offers Reinstall for a withdrawn build the index replaces', () => {
    const withdrawn = {
      ...INSTALLED,
      lifecycle: KB_TOOL_LIFECYCLE.withdrawn,
      replacementAvailable: true,
    };
    expect(toolPageModel(withdrawn, undefined, ON, KEPT)).toMatchObject({
      installed: false,
      dock: PAGE_DOCK.reinstall,
      keptData: null,
    });
  });

  it('shows the data a removed tool left behind (6e)', () => {
    expect(toolPageModel(TOOL, undefined, ON, KEPT).keptData).toBe(KEPT);
  });
});

const TRAINER = catalogueTool('intonation', {
  name: 'Intonation trainer',
  sizeBytes: 1_200_000,
  requires: ['drone'],
});
const DRONE = catalogueTool('drone', {
  name: 'Drone',
  icon: 'sound',
  sizeBytes: 1_100_000,
  hasHomeTile: true,
});
const RECORDER = catalogueTool('recorder', {
  name: 'Practice recorder',
  sizeBytes: 1_600_000,
});
const DRONE_ON_PHONE: ToolCatalogueTool = {
  ...DRONE,
  installedVersion: '1.0.0',
  installedBytes: 3_000_000,
};
const TANPURA = catalogueTool('tanpura', {
  name: 'Tanpura',
  sizeBytes: 900_000,
});
const DRONE_NEEDS_TANPURA = { ...DRONE, requires: [TANPURA.toolId] };
const NO_JOBS = {};

function trainerPage(
  needs: ReturnType<typeof needRows>,
  trainerJob?: ToolJob,
  downloads: KB_TOOL_DOWNLOADS = ON,
) {
  return toolPageModel(TRAINER, trainerJob, downloads, NO_TOOL_DATA, needs);
}

describe('a tool that needs another tool', () => {
  it('lists a missing requirement and offers to install both (3c)', () => {
    const needs = needRows(catalogue(TRAINER, [DRONE]), TRAINER, [], NO_JOBS);
    expect(needs).toEqual([
      expect.objectContaining({
        toolId: 'drone',
        name: 'Drone',
        state: NEED_STATE.missing,
        sizeBytes: 1_100_000,
        hasTile: true,
      }),
    ]);
    expect(trainerPage(needs)).toMatchObject({
      dock: PAGE_DOCK.install,
      needs,
      requirement: null,
      toInstall: needs,
      installBytes: 2_300_000,
    });
  });

  it('shows the requirement downloading in the dock while it installs first (C1)', () => {
    const droneJob = job(STAGE.downloading);
    const jobs = { drone: droneJob, intonation: job(STAGE.downloading) };
    const needs = needRows(catalogue(TRAINER, [DRONE]), TRAINER, [], jobs);
    const page = trainerPage(needs, jobs.intonation);
    expect(needs[0]).toMatchObject({
      state: NEED_STATE.running,
      job: droneJob,
    });
    expect(page.dock).toBe(PAGE_DOCK.downloading);
    expect(page.requirement).toBe(needs[0]);
    expect(page.dockJob).toBe(droneJob);
  });

  it('follows the requirement into its check (C1)', () => {
    const jobs = { drone: job(STAGE.checking) };
    const needs = needRows(catalogue(TRAINER, [DRONE]), TRAINER, [], jobs);
    expect(trainerPage(needs, job(STAGE.downloading)).dock).toBe(
      PAGE_DOCK.checking,
    );
  });

  it('leaves a requirement installing on its own out of an idle page', () => {
    const jobs = { drone: job(STAGE.downloading) };
    const needs = needRows(catalogue(TRAINER, [DRONE]), TRAINER, [], jobs);
    expect(trainerPage(needs)).toMatchObject({
      dock: PAGE_DOCK.install,
      requirement: null,
      toInstall: [],
      installBytes: 1_200_000,
    });
  });

  it('counts a requirement whose install just ended as on this phone', () => {
    const jobs = { drone: job(STAGE.installed) };
    const needs = needRows(catalogue(TRAINER, [DRONE]), TRAINER, [], jobs);
    expect(needs[0]?.state).toBe(NEED_STATE.onPhone);
    expect(trainerPage(needs)).toMatchObject({
      toInstall: [],
      installBytes: 1_200_000,
    });
  });

  it('lists the requirement of a requirement first, and installs all three', () => {
    const tools = catalogue(TRAINER, [DRONE_NEEDS_TANPURA, TANPURA]);
    const needs = needRows(tools, TRAINER, [], NO_JOBS);
    expect(needs.map((need) => [need.name, need.state])).toEqual([
      ['Tanpura', NEED_STATE.missing],
      ['Drone', NEED_STATE.missing],
    ]);
    expect(trainerPage(needs)).toMatchObject({
      dock: PAGE_DOCK.install,
      installBytes: 3_200_000,
    });
    expect(trainerPage(needs).toInstall).toHaveLength(2);
  });

  it('turns Install off when a requirement of a requirement is not available', () => {
    const unlisted = { ...TANPURA, version: null };
    const tools = catalogue(TRAINER, [DRONE_NEEDS_TANPURA, unlisted]);
    const needs = needRows(tools, TRAINER, [], NO_JOBS);
    expect(needs.map((need) => [need.name, need.state])).toEqual([
      ['Tanpura', NEED_STATE.unavailable],
      ['Drone', NEED_STATE.missing],
    ]);
    expect(trainerPage(needs).dock).toBe(PAGE_DOCK.unavailable);
  });

  it('says a requirement already installed is on this phone (C2)', () => {
    const catalogue = catalogue(TRAINER, [DRONE_ON_PHONE]);
    const needs = needRows(catalogue, TRAINER, [], NO_JOBS);
    expect(needs[0]?.state).toBe(NEED_STATE.onPhone);
    expect(trainerPage(needs).dock).toBe(PAGE_DOCK.install);
  });

  it('names a built-in requirement the index does not list, as on this phone (C2)', () => {
    const built = [{ id: 'drone', name: 'Drone', icon: 'sound' as const }];
    expect(
      needRows(catalogue(TRAINER), TRAINER, built, NO_JOBS)[0],
    ).toMatchObject({
      name: 'Drone',
      icon: 'sound',
      state: NEED_STATE.onPhone,
    });
  });

  it('disables Install while a requirement is not available (C3)', () => {
    const unlisted = { ...DRONE, version: null };
    const needs = needRows(
      catalogue(TRAINER, [unlisted]),
      TRAINER,
      [],
      NO_JOBS,
    );
    expect(needs[0]?.state).toBe(NEED_STATE.unavailable);
    expect(trainerPage(needs).dock).toBe(PAGE_DOCK.unavailable);
  });

  it('still asks for downloads first when a requirement is not available', () => {
    const needs = needRows(catalogue(TRAINER), TRAINER, [], NO_JOBS);
    expect(needs[0]?.state).toBe(NEED_STATE.unavailable);
    expect(trainerPage(needs, undefined, KB_TOOL_DOWNLOADS.off).dock).toBe(
      PAGE_DOCK.optIn,
    );
  });

  it('lists every missing requirement (C4)', () => {
    const ear = { ...TRAINER, requires: ['drone', 'recorder'] };
    const needs = needRows(catalogue(ear, [DRONE, RECORDER]), ear, [], NO_JOBS);
    expect(needs.map((need) => [need.name, need.state])).toEqual([
      ['Drone', NEED_STATE.missing],
      ['Practice recorder', NEED_STATE.missing],
    ]);
  });

  it('drops the Needs section once the tool is installed', () => {
    const needs = needRows(catalogue(TRAINER, [DRONE]), TRAINER, [], NO_JOBS);
    expect(
      toolPageModel(
        { ...TRAINER, installedVersion: '1.0.0', installedBytes: 1 },
        undefined,
        ON,
        NO_TOOL_DATA,
        needs,
      ).needs,
    ).toEqual([]);
  });
});
