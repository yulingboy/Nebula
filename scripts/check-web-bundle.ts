import { readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { resolve } from 'node:path';

const dist = resolve(import.meta.dir, '../apps/web/dist');
const manifest: Record<string, { file: string; imports?: string[] }> = JSON.parse(
  readFileSync(resolve(dist, '.vite/manifest.json'), 'utf8'),
);
const seen = new Set<string>();
function measure(key: string): number {
  if (seen.has(key)) return 0;
  seen.add(key);
  const chunk = manifest[key];
  if (!chunk) throw new Error('Missing Vite manifest entry ' + key);
  const bytes = gzipSync(readFileSync(resolve(dist, chunk.file))).length;
  console.log(chunk.file, bytes, 'gzip bytes');
  return bytes + (chunk.imports ?? []).reduce((sum, id) => sum + measure(id), 0);
}
const size = measure('index.html');
const budget = 250_000;
console.log('Initial JS', size, 'gzip bytes, budget', budget);
if (size > budget) throw new Error('Initial JavaScript exceeds gzip budget');
