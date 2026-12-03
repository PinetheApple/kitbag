import { RuleTester } from '@typescript-eslint/rule-tester';

import { pluginApiTypesOnly } from './plugin-api-types-only.ts';

const ruleTester = new RuleTester();

ruleTester.run('plugin-api-types-only', pluginApiTypesOnly, {
  valid: [
    "import type { ToolHost } from '@kitbag/core-plugin-api';",
    "import { type ToolHost, type ToolPlugin } from '@kitbag/core-plugin-api';",
    "export type { ToolHost } from '@kitbag/core-plugin-api';",
    "export { type ToolHost } from '@kitbag/core-plugin-api';",
    "export type * from '@kitbag/core-plugin-api';",
    "import type * as Api from '@kitbag/core-plugin-api';",
    "import type Api = require('@kitbag/core-plugin-api');",
    "import { modulo } from '@kitbag/core-theory';",
  ],
  invalid: [
    {
      code: "import { TOOL_ID } from '@kitbag/core-plugin-api';",
      errors: [{ messageId: 'valueImport' }],
    },
    {
      code: "import { TOOL_ID, type ToolHost } from '@kitbag/core-plugin-api';",
      errors: [{ messageId: 'valueImport' }],
    },
    {
      code: "import * as Api from '@kitbag/core-plugin-api';",
      errors: [{ messageId: 'valueImport' }],
    },
    {
      code: "import Api = require('@kitbag/core-plugin-api');",
      errors: [{ messageId: 'valueImport' }],
    },
    {
      code: "import Api from '@kitbag/core-plugin-api';",
      errors: [{ messageId: 'valueImport' }],
    },
    {
      code: "import {} from '@kitbag/core-plugin-api';",
      errors: [{ messageId: 'valueImport' }],
    },
    {
      code: "import '@kitbag/core-plugin-api';",
      errors: [{ messageId: 'valueImport' }],
    },
    {
      code: "export { TOOL_ID } from '@kitbag/core-plugin-api';",
      errors: [{ messageId: 'valueImport' }],
    },
    {
      code: "export * from '@kitbag/core-plugin-api';",
      errors: [{ messageId: 'valueImport' }],
    },
  ],
});
