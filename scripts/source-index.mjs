import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const revision = execFileSync('git', ['rev-parse', 'HEAD'], {encoding:'utf8'}).trim();
const read = name => execFileSync('git', ['show', revision + ':' + name], {maxBuffer: 8 * 1024 * 1024});
const entries = JSON.parse(read('index.json'));
const keys = new Set();
assert.ok(entries.length > 0);
for (const item of entries) {
  assert.match(item.fileName, /^[a-zA-Z0-9_-]+\.js$/);
  assert.ok(item.key && !keys.has(item.key), item.fileName);
  keys.add(item.key);
  const bytes = read(item.fileName);
  const text = bytes.toString('utf8');
  assert.equal(text.match(/^\s*version\s*=\s*["']([^"']+)["']/m)?.[1], item.version, item.fileName);
  assert.equal(text.match(/^\s*key\s*=\s*["']([^"']+)["']/m)?.[1], item.key, item.fileName);
  item.revision = revision;
  item.sha256 = createHash('sha256').update(bytes).digest('hex');
  item.url = 'https://sources.ggmorning.top/sources/' + revision + '/' + item.fileName;
}
assert.ok(Array.isArray(JSON.parse(read('animeko_bt.json')).mediaSources));
writeFileSync(process.argv[2], JSON.stringify(entries));
console.log('Verified', entries.length, 'sources at', revision);
