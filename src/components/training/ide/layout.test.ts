import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DEFAULT_LAYOUT, changeView, makeRoom, parseLayout, viewState, withTool, withView, withoutTool, type Layout } from './layout.ts';

const apply = (l: Layout, change: Partial<Layout>): Layout => ({ ...l, ...change });
const all = () => true;

test('a missing, broken or foreign layout is the default', () => {
  for (const raw of [null, '', 'nope', '[]', 'null', '7']) assert.equal(parseLayout(raw).view, 'learn');
  const bad = parseLayout(JSON.stringify({ view: 'zzz', views: { learn: { zones: { lesson: true } } }, tools: ['ascope', 'gone'] }));
  assert.deepEqual([bad.view, bad.views, bad.tools, bad.tool], ['learn', {}, ['ascope'], 'ascope']);
});

test('open and closed tools carry over from the old one-column-per-tool layout', () => {
  const l = parseLayout(null, JSON.stringify({ tools: ['ds', 'ascope', 'docs'], weights: {}, dismissed: ['pathplanner'] }));
  assert.deepEqual([l.tools, l.dismissed, l.view], [['ascope', 'docs'], ['pathplanner'], 'learn']);
});

test('a saved layout reads back as it was', () => {
  let l = apply(DEFAULT_LAYOUT, withView(DEFAULT_LAYOUT, 'tune', all));
  l = apply(l, changeView(l, { weights: { dock: 3 } }));
  assert.deepEqual(parseLayout(JSON.stringify(l)), l);
});

test('hiding every zone leaves the code', () => {
  const l = apply(DEFAULT_LAYOUT, changeView(DEFAULT_LAYOUT, { zones: { lesson: false, code: false } }));
  assert.deepEqual(viewState(l).zones, { lesson: false, code: true, dock: false });
});

test('a closed tool stays closed until it is opened by hand', () => {
  let l = apply(DEFAULT_LAYOUT, withTool(DEFAULT_LAYOUT, 'ascope', 'auto'));
  assert.ok(viewState(l).zones.dock);
  l = apply(l, withoutTool(l, 'ascope'));
  assert.equal(viewState(l).zones.dock, false);
  l = apply(l, withTool(l, 'ascope', 'auto'));
  assert.deepEqual(l.tools, []);
  l = apply(l, withTool(l, 'ascope', 'manual'));
  assert.deepEqual([l.tools, l.dismissed], [['ascope'], []]);
});

test("a tool opening by itself doesn't cover the one being used", () => {
  let l = apply(DEFAULT_LAYOUT, withTool(DEFAULT_LAYOUT, 'docs', 'manual'));
  l = apply(l, withTool(l, 'ascope', 'auto'));
  assert.deepEqual([l.tools, l.tool], [['docs', 'ascope'], 'docs']);
});

test('each view remembers its own arrangement', () => {
  let l = apply(DEFAULT_LAYOUT, changeView(DEFAULT_LAYOUT, { zones: { lesson: false } }));
  l = apply(l, withView(l, 'drive', all));
  assert.deepEqual(viewState(l).zones, { lesson: false, code: false, dock: true });
  l = apply(l, withView(l, 'learn', all));
  assert.equal(viewState(l).zones.lesson, false);
});

test('a view whose tool is not available opens nothing', () => {
  assert.deepEqual(withView(DEFAULT_LAYOUT, 'paths', () => false), { view: 'paths', views: {} });
});

test('picking the current view again puts it back as it started', () => {
  let l = apply(DEFAULT_LAYOUT, changeView(DEFAULT_LAYOUT, { zones: { code: false, dock: true }, weights: { lesson: 5 } }));
  l = apply(l, withView(l, 'learn', all));
  assert.deepEqual(viewState(l), viewState(DEFAULT_LAYOUT));
});

test('on a small screen, code and tools trade places beside the lesson', () => {
  let l = apply(DEFAULT_LAYOUT, withTool(DEFAULT_LAYOUT, 'ascope', 'auto'));
  l = apply(l, makeRoom(l, 'dock'));
  assert.deepEqual(viewState(l).zones, { lesson: true, code: false, dock: true });
  l = apply(l, changeView(l, { zones: { code: true } }));
  l = apply(l, makeRoom(l, 'code'));
  assert.deepEqual(viewState(l).zones, { lesson: true, code: true, dock: false });
});
