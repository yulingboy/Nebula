/// <reference types="bun" />
import { expect, test } from 'bun:test';
import { restoreTabs, workspaceReducer, tabUrl, type WorkspaceState } from './workspace';

const app = {
  id: 'one',
  name: '应用',
  url: 'https://example.test/',
  slug: 'example',
  isFavorite: false,
};
const empty: WorkspaceState = { tabs: [], activeId: null };
const initial = workspaceReducer(empty, { type: 'open', app, path: '/tasks?sort=asc#top' });

test('tab restoration never restores live frames or duplicate entries', () => {
  const data = JSON.stringify([null, ...initial.tabs, ...initial.tabs]);
  const tabs = restoreTabs(data);
  expect(tabs).toHaveLength(1);
  expect(tabUrl(tabs[0]!)).toBe('/apps/example/tasks?sort=asc#top');
  expect(tabs[0]).not.toHaveProperty('src');
  expect(restoreTabs('bad json')).toEqual([]);
});
test('child navigation updates the saved URL without reloading the iframe', () => {
  const state = workspaceReducer(initial, {
    type: 'route',
    id: app.id,
    path: '/next',
    title: 'Next',
  });
  expect(state.tabs[0]).toMatchObject({
    src: 'https://example.test/tasks?sort=asc#top',
    pageTitle: 'Next',
    path: '/next',
  });
  expect(workspaceReducer(state, { type: 'open', app, path: '/next' }).tabs).toHaveLength(1);
});
test('closing an active tab selects its left neighbor and preserves the mounted frame', () => {
  const list = workspaceReducer(initial, { type: 'directory' });
  expect(workspaceReducer(list, { type: 'close', id: 'apps-directory' })).toEqual(initial);
  expect(workspaceReducer(initial, { type: 'close', id: app.id })).toEqual(empty);
});
test('changing an application URL resets its old page and load state', () => {
  const loaded = workspaceReducer(initial, { type: 'loaded', id: app.id });
  const moved = workspaceReducer(loaded, {
    type: 'catalog',
    apps: [{ ...app, url: 'https://new.test/' }],
    canBrowse: true,
  });
  expect(moved.tabs[0]).toMatchObject({ url: 'https://new.test/', path: undefined, loaded: false });
  expect(tabUrl(moved.tabs[0]!)).toBe('/apps/example');
});
test('catalog reconciliation removes revoked apps and clears the directory after access loss', () => {
  expect(workspaceReducer(initial, { type: 'catalog', apps: [], canBrowse: true })).toEqual(empty);
  const list = workspaceReducer(initial, { type: 'directory' });
  expect(workspaceReducer(list, { type: 'catalog', apps: [app], canBrowse: false })).toEqual(empty);
});

test('a background route cannot activate its tab and late events cannot resurrect closed frames', () => {
  const directory = workspaceReducer(initial, { type: 'directory' });
  const event = { type: 'route', id: app.id, path: '/status', title: 'Status' } as const;
  const background = workspaceReducer(directory, event);
  expect(background.activeId).toBe('apps-directory');
  expect(background.tabs[0]).toMatchObject({ path: '/status', pageTitle: 'Status' });
  const closed = workspaceReducer(background, { type: 'close', id: app.id });
  expect(workspaceReducer(closed, event)).toBe(closed);
});
