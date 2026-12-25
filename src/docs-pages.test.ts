import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';

const DOCS = path.resolve(import.meta.dirname, '../docs');
const MIN_WORDS = 25;

/** The words a reader sees: no front matter, imports, comments, headings, tags or link targets. */
function wordsIn(text: string): number {
  const body = text
    .replace(/^---\n[\s\S]*?\n---\n/, '')
    .replace(/<!--[\s\S]*?-->|\{\/\*[\s\S]*?\*\/\}/g, '')
    .replace(/^(import|export) .*$/gm, '')
    .replace(/^#{1,6} .*$/gm, '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/\]\([^)]*\)/g, ' ');
  return body.match(/[\p{L}\p{N}]+/gu)?.length ?? 0;
}

test('no page in docs/ is only a title', () => {
  const empty = fs
    .readdirSync(DOCS, { recursive: true, encoding: 'utf8' })
    .filter((f) => /\.mdx?$/.test(f) && wordsIn(fs.readFileSync(path.join(DOCS, f), 'utf8')) < MIN_WORDS);
  assert.deepEqual(empty, [], `write these pages, or remove them until they're written (under ${MIN_WORDS} words)`);
});

test('a title-only page counts as empty', () => {
  assert.equal(wordsIn("---\ntitle: X\n---\nimport A from 'b';\n\n# ⚙️ Introduction To Controls\n"), 0);
  assert.equal(wordsIn('# T\n\nThree [real words](./A_LONG_LINK.md)\n'), 3);
});
