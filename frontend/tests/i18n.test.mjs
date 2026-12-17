import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const frontendDir = path.resolve(__dirname, '..');

function extractTranslationKeys(filePath) {
  const content = fs.readFileSync(filePath, 'utf-8');
  const keys = [];
  const seen = new Set();

  for (const line of content.split(/\r?\n/)) {
    if (/^\s*\/\//.test(line)) continue;
    const match = line.match(/^\s{2}([a-zA-Z0-9_]+):\s*(.*)$/);
    if (!match) continue;
    const [, key, rest] = match;
    assert.equal(seen.has(key), false, `Duplicate translation key "${key}" in ${path.basename(filePath)}`);
    seen.add(key);
    keys.push(key);

    if (rest === "''" || rest === "''," || rest === '""' || rest === '"",') {
      assert.fail(`Empty translation value for key "${key}" in ${path.basename(filePath)}`);
    }
  }

  return keys;
}

describe('Frontend i18n and build tests', () => {
  it('keeps en.ts and de.ts translation keys in 100% parity with non-empty values', () => {
    const enKeys = extractTranslationKeys(path.join(frontendDir, 'src', 'i18n', 'en.ts'));
    const deKeys = extractTranslationKeys(path.join(frontendDir, 'src', 'i18n', 'de.ts'));

    assert.ok(enKeys.length > 50, 'Expected substantial translation key set');

    const enSet = new Set(enKeys);
    const deSet = new Set(deKeys);

    const missingInDe = enKeys.filter((k) => !deSet.has(k));
    const extraInDe = deKeys.filter((k) => !enSet.has(k));

    assert.deepEqual(missingInDe, [], `Missing keys in de.ts: ${missingInDe.join(', ')}`);
    assert.deepEqual(extraInDe, [], `Extra keys in de.ts: ${extraInDe.join(', ')}`);
  });

  it('produces valid Vite production bundle in dist/', () => {
    const distDir = path.join(frontendDir, 'dist');
    const indexHtml = path.join(distDir, 'index.html');
    const assetsDir = path.join(distDir, 'assets');

    assert.equal(fs.existsSync(indexHtml), true, 'dist/index.html missing');
    assert.equal(fs.existsSync(assetsDir), true, 'dist/assets directory missing');

    const assetFiles = fs.readdirSync(assetsDir);
    assert.ok(
      assetFiles.some((f) => f.endsWith('.js')),
      'Expected at least one JS bundle in dist/assets'
    );
    assert.ok(
      assetFiles.some((f) => f.endsWith('.css')),
      'Expected at least one CSS bundle in dist/assets'
    );
  });
});
