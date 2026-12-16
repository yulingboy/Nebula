/**
 * 在 API 运行后执行：bun run --filter @workspace/contracts generate
 * 输出 packages/contracts/src/openapi.d.ts，供 openapi-fetch 客户端类型使用。
 */
import { writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import openapiTS, { astToString } from 'openapi-typescript';
import { config as loadEnv } from 'dotenv';

loadEnv({ path: fileURLToPath(new URL('../../../.env', import.meta.url)) });

const apiUrl = (process.env.API_INTERNAL_URL ?? 'http://127.0.0.1:3000').replace(/\/$/, '');
const source = `${apiUrl}/api/docs-json`;
const response = await fetch(source);
if (!response.ok) {
  throw new Error(`无法读取 OpenAPI 文档（${source}）：HTTP ${response.status}`);
}
const spec = (await response.json()) as Parameters<typeof openapiTS>[0];
const ast = await openapiTS(spec);
const output = fileURLToPath(new URL('../src/openapi.d.ts', import.meta.url));
await writeFile(
  output,
  `${astToString(ast)}\n/* eslint-disable */\n// 此文件由 scripts/generate-openapi.ts 自动生成，请勿手动编辑。\n`,
  'utf8',
);
console.log(`OpenAPI 类型已生成：${output}`);
