import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

import type { CompiledToolManifest } from '@kitbag/core-plugin-api';
import { downloadablePackages } from 'eslint-plugin-kitbag';

import type { ToolMetadata } from './manifest.ts';
import { MONOREPO_DIR } from './paths.ts';

const PACKAGES = path.join(MONOREPO_DIR, 'packages');
const COMPILED_MANIFEST = 'manifest.ts';

interface PackageJson {
  readonly kitbag: { readonly tool: ToolMetadata };
}

function buildMetadata(dir: string): ToolMetadata {
  const pkg = JSON.parse(
    readFileSync(path.join(PACKAGES, dir, 'package.json'), 'utf8'),
  ) as PackageJson;
  return pkg.kitbag.tool;
}

async function compiledManifest(dir: string): Promise<CompiledToolManifest> {
  const module = (await import(
    path.join(PACKAGES, dir, COMPILED_MANIFEST)
  )) as { readonly manifest: CompiledToolManifest };
  return module.manifest;
}

describe('a downloadable tool package', () => {
  it.each(downloadablePackages(PACKAGES))(
    '%s builds with the metadata of its compiled manifest',
    async (dir) => {
      const { id, name, icon, summary, routes } = await compiledManifest(dir);
      const metadata = buildMetadata(dir);
      expect(metadata).toMatchObject({ id, name, icon, summary });
      expect([...metadata.routes].sort()).toEqual(Object.values(routes).sort());
      expect(metadata.homeTile).toEqual({ label: name, route: routes.home });
    },
  );
});
