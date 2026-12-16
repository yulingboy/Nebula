/**
 * 本机开发环境初始化：只负责生成 .env，不覆盖已有文件。
 * 生产环境请使用 .env.production.example 并显式配置所有密钥。
 */
import { randomBytes } from 'node:crypto';
import { chmod, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const envPath = `${root}.env`;
const examplePath = `${root}.env.example`;

try {
  await readFile(envPath, 'utf8');
  console.log('.env 已存在，未做修改。如需重新生成，请先备份并删除现有 .env。');
  process.exit(0);
} catch {
  // 不存在时从模板生成。
}

let content = await readFile(examplePath, 'utf8');
const replacements: Record<string, string> = {
  BETTER_AUTH_SECRET: randomBytes(48).toString('base64'),
  INTEGRATION_ENCRYPTION_KEY: randomBytes(32).toString('base64'),
  SETUP_TOKEN: randomBytes(24).toString('hex'),
};
for (const [key, value] of Object.entries(replacements)) {
  content = content.replace(new RegExp(`^${key}=.*$`, 'm'), `${key}=${value}`);
}
await writeFile(envPath, content, { mode: 0o600 });
await chmod(envPath, 0o600);
console.log('已生成 .env（权限 600）并写入随机密钥。');
console.log('请查看 .env 中的 SETUP_TOKEN，首次打开 Web 时用于初始化管理员。');
