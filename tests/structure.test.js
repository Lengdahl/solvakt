import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const files = new Set(
  ['src', 'assets'].flatMap((dir) =>
    readdirSync(join(root, dir), { recursive: true }).map(
      (name) => dir + '/' + name.replaceAll('\\', '/'),
    ),
  ),
);

test('the entry page reaches every module, stylesheet and game asset without circular imports', () => {
  const seen = new Set(),
    pending = new Set();
  function visit(file) {
    assert.ok(!pending.has(file), 'Circular dependency: ' + [...pending, file].join(' → '));
    if (seen.has(file)) return;
    seen.add(file);
    if (!/\.(html|css|js)$/.test(file)) return;
    pending.add(file);
    const source = readFileSync(join(root, file), 'utf8');
    const references = file.endsWith('.html')
      ? /\b(?:src|href)="([^"#]+)"/g
      : file.endsWith('.css')
        ? /url\(['"]?([^'")]+)['"]?\)/g
        : /(?:\bfrom\s+|\bimport\s+|new URL\()['"]([^'"]+)['"]/g;
    for (const [, url] of source.matchAll(references)) {
      const target = relative(root, resolve(root, dirname(file), url)).replaceAll('\\', '/');
      assert.ok(files.has(target), file + ' has a missing or miscapitalized reference to ' + url);
      visit(target);
    }
    pending.delete(file);
  }
  visit('index.html');
  for (const name of files) {
    if (/\.(js|css|webp|svg|woff2)$/.test(name)) assert.ok(seen.has(name), 'Unreachable file: ' + name);
  }
});
