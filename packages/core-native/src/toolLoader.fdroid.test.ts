import { describe, expect, it, vi } from 'vitest';

vi.mock('./NativeKitbagTools', () => ({ getKitbagTools: vi.fn() }));

const real = await import('./toolLoader.ts');
const stub = await import('./toolLoader.fdroid.ts');

const ID = 'sample';

describe('toolLoader (fdroid)', () => {
  it('exports what the downloading build exports', () => {
    expect(Object.keys(stub).sort()).toEqual(Object.keys(real).sort());
  });

  it('fails every load at verify, as an uninstalled tool does', async () => {
    const result = await stub.loadTool(
      ID,
      {} as Parameters<typeof stub.loadTool>[1],
    );

    expect(result).toMatchObject({
      ok: false,
      error: {
        id: ID,
        stage: stub.TOOL_LOAD_STAGE.verify,
        code: stub.TOOL_LOAD_CODE.unverified,
      },
    });
  });

  it('has no tool starts or deaths to track', async () => {
    await expect(stub.toolStartState()).resolves.toEqual({
      diedLoading: [],
      stopped: [],
    });
    expect(() => {
      stub.endToolLoading(ID);
      stub.forgetToolDeaths(ID);
    }).not.toThrow();
  });
});
