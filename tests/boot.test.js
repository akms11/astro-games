import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const html = readFileSync(resolve(root, 'index.html'), 'utf8');
const viteConfig = readFileSync(resolve(root, 'vite.config.js'), 'utf8');
const appSource = readFileSync(resolve(root, 'src/App.jsx'), 'utf8');

test('boot splash has a Persian failure state and retry button', () => {
  assert.match(html, /class="boot"/);
  assert.match(html, /در حال گشودن گنبد آسمان/);
  assert.match(html, /boot--error/);
  assert.match(html, /id="boot-retry"/);
  assert.match(html, /تلاش دوباره/);
  assert.match(html, /window\.location\.reload\(\)/);
  assert.match(html, /<script nomodule>/);
  assert.match(html, /مرورگر شما قدیمی است/);
});

test('boot guard runs before the module script and catches errors and slow loads', () => {
  const guardAt = html.indexOf('TIMEOUT_MS');
  const moduleAt = html.search(/<script type="module"[^>]*src=/);
  assert.ok(guardAt > 0, 'boot guard script is present');
  assert.ok(moduleAt > 0, 'module entry script is present');
  assert.ok(guardAt < moduleAt, 'boot guard must run before the module entry script');
  assert.match(html, /addEventListener\('error'/);
  assert.match(html, /unhandledrejection/);
  assert.match(html, /MutationObserver/);
  assert.match(html, /setTimeout\(/);
});

test('entry HTML does not depend on third-party scripts, styles or fonts', () => {
  const tags = html.match(/<(?:script|link)[^>]*>/g) ?? [];
  for (const tag of tags) {
    const url = (tag.match(/(?:src|href)="([^"]+)"/) ?? [])[1];
    if (!url) continue;
    const isStylesheet = /rel="(?:stylesheet|preload|modulepreload|preconnect|dns-prefetch)"/.test(tag);
    const isScript = /<script/.test(tag);
    if (!isStylesheet && !isScript) continue;
    assert.ok(!/^https?:\/\//.test(url), `external runtime resource in index.html: ${url}`);
  }
});

test('build targets older browsers and game chunks have a timeout instead of an endless loader', () => {
  assert.doesNotMatch(viteConfig, /target:\s*['"]es2022['"]/);
  assert.match(viteConfig, /target:\s*\[?\s*['"]es20(19|20)['"]/);
  assert.match(appSource, /function lazyGame\(/);
  assert.match(appSource, /game-chunk-timeout/);
  const lazyCalls = appSource.match(/component: lazyGame\(\(\) => import\(/g) ?? [];
  assert.equal(lazyCalls.length, 20);
});

test('built index.html keeps the boot guard before the module script when dist exists', (t) => {
  const builtPath = resolve(root, 'dist/index.html');
  if (!existsSync(builtPath)) {
    t.skip('dist/index.html is not built yet');
    return;
  }
  const built = readFileSync(builtPath, 'utf8');
  assert.match(built, /id="boot-retry"/);
  assert.match(built, /<script nomodule>/);
  const guardAt = built.indexOf('TIMEOUT_MS');
  const moduleAt = built.search(/<script type="module"[^>]*src=/);
  assert.ok(guardAt > 0 && moduleAt > 0 && guardAt < moduleAt);
});
