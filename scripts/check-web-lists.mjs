// Run against local Vite. API responses are fixtures.
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
const base = process.env.WEB_TEST_URL || 'http://localhost:5173';
const browser = await chromium.launch({ channel: process.env.CHROME_CHANNEL || 'chrome' });
try {
  const page = await browser.newPage({
    viewport: { width: 1440, height: 900 },
    reducedMotion: 'reduce',
  });
  page.setDefaultTimeout(8000);
  const requests = [];
  const user = {
    id: '1',
    name: '测试用户',
    email: 'user@example.com',
    groups: [],
    counts: { apps: 1, sessions: 1 },
    createdAt: '2026-01-01T00:00:00Z',
  };
  const button = (name) => page.getByRole('button', { name, exact: true });
  let totalPages = 5;
  let pendingSave;
  let saveCount = 0;
  await page.route('**/api/v1/**', async (route) => {
    const url = new URL(route.request().url());
    const path = url.pathname.slice('/api/v1/'.length);
    const params = Object.fromEntries(url.searchParams);
    if (path === 'users/me')
      return route.fulfill({
        json: {
          user,
          permissions: ['admin:access', 'user:read', 'user:manage', 'audit:read', 'audit:export'],
        },
      });
    if (path === 'users') {
      if (route.request().method() === 'POST') {
        saveCount++;
        pendingSave = route;
        return;
      }
      if (params.search === 'slow') return; // 由下一次查询取消
      requests.push(params);
      const current = Number(params.page);
      const items = [{ ...user, id: '2', name: '用户' + current + (params.search || '') }];
      if (current > 1) {
        for (let i = 1; i < 10; i++)
          items.push({ ...user, id: String(i + 2), name: '同页用户 ' + i });
      }
      return route.fulfill({
        json: {
          items: current > totalPages ? [] : items,
          pagination: { page: current, total: totalPages * 10, totalPages, pageSize: 10 },
        },
      });
    }
    if (path === 'audit-logs/export')
      return route.fulfill({ body: 'id,name', contentType: 'text/csv' });
    return route.fulfill({ json: { items: [], pagination: { total: 0, totalPages: 0, page: 1 } } });
  });
  await page.goto(base + '/admin/users');
  await page.getByText('用户1', { exact: true }).waitFor();
  if (process.env.SNAP_DIR) {
    for (const width of [1440, 390]) {
      await page.setViewportSize({ width, height: 900 });
      for (const mode of ['light', 'dark']) {
        await page.evaluate(
          (value) => document.documentElement.setAttribute('data-mantine-color-scheme', value),
          mode,
        );
        await page.waitForLoadState('networkidle');
        await page
          .getByRole('button', { name: '打开导航' })
          .waitFor({ state: width === 390 ? 'visible' : 'hidden' });
        await page.evaluate(
          () =>
            new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
        );
        await page.screenshot({
          path: process.env.SNAP_DIR + '/' + width + '-' + mode + '.png',
          animations: 'disabled',
        });
      }
    }
    await page.setViewportSize({ width: 1440, height: 900 });
  }

  const search = page.getByPlaceholder('搜索姓名或邮箱');
  const row = (name) => page.getByText(name, { exact: true }).waitFor();
  const table = page.getByRole('region', { name: '可滚动数据表格' });
  await page.setViewportSize({ width: 390, height: 900 });
  await button('打开导航').waitFor();
  await table.evaluate((node) => {
    node.scrollLeft = 80;
  });
  await button('下一页').click();
  await row('用户2');
  assert.equal(await table.evaluate((node) => node.scrollLeft), 80);
  assert(
    await table.evaluate((node) => {
      node.scrollTop = 100;
      return node.scrollTop > 0;
    }),
  );
  await button('下一页').click();
  await row('用户3');
  assert.equal(await table.evaluate((node) => node.scrollTop), 0);
  await page.setViewportSize({ width: 1440, height: 900 });
  await button('折叠侧边栏').waitFor();
  requests.length = 0;
  await search.fill('测试');
  await row('用户1测试');
  assert.deepEqual(
    requests.map(({ page, search }) => [page, search]),
    [['1', '测试']],
  );

  // 筛选应同时提交输入框中尚未防抖的内容。
  requests.length = 0;
  await search.fill('新条件');
  await page.getByText('启用', { exact: true }).click();
  await row('用户1新条件');
  assert.equal(requests.length, 1);
  assert.equal(requests[0].status, 'active');

  totalPages = 2;
  await button('第 4 页').click();
  await row('用户2新条件');
  assert.equal(await button('第 2 页').getAttribute('aria-current'), 'page');
  await button('新建用户').click();
  const name = page.getByPlaceholder('例如：张三');
  await name.fill('张');
  await page.getByPlaceholder('user@example.com').fill('test@example.com');
  await page.locator('input[type=password]').first().fill('Long_password_123');
  await page.locator('input[type=password]').last().fill('Long_password_123');
  await button('创建用户').click();
  await page.getByText('姓名至少需要 2 个字符').waitFor();
  assert(await name.evaluate((input) => document.activeElement === input));
  await page.setViewportSize({ width: 390, height: 600 });
  assert.equal(await name.inputValue(), '张');
  await name.fill('测试用户');
  const saving = page.waitForRequest(
    (req) => req.method() === 'POST' && req.url().endsWith('/users'),
  );
  await button('创建用户').click();
  await saving;
  await page.keyboard.press('Escape');
  assert(await button('取消').isDisabled());
  assert.equal(saveCount, 1);
  await pendingSave.fulfill({ status: 409, json: { message: '模拟冲突' } });
  await button('取消').click();
  assert(await table.evaluate((node) => node.scrollWidth > node.clientWidth));
  assert(await page.locator('main').evaluate((node) => node.scrollWidth === node.clientWidth));

  // 保持慢请求未完成，验证新关键词会真正取消 fetch。
  const slow = (req) => new URL(req.url()).searchParams.get('search') === 'slow';
  const started = page.waitForRequest(slow);
  await search.fill('slow');
  await started;
  const aborted = page.waitForEvent('requestfailed', { predicate: slow });
  await search.fill('fast');
  await row('用户1fast');
  await aborted;
  await page.goto(base + '/admin/audit-logs');
  const audit = page.getByPlaceholder('搜索操作、操作人、资源或请求 ID');
  await audit.fill('导出 + &');
  const request = page.waitForRequest((req) => req.url().includes('/audit-logs/export?'));
  const downloaded = page.waitForEvent('download');
  await button('导出 CSV').click();
  assert.equal(new URL((await request).url()).searchParams.get('search'), '导出 + &');
  assert.equal(await (await downloaded).failure(), null);
  await page.close();
} finally {
  await browser.close();
}
console.log('List and form browser checks passed');
