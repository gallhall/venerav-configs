// Import indexed sources only. Never merge upstream workflows, tools or docs.
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';

const git = (...args) => execFileSync('git', args, {maxBuffer: 8 * 1024 * 1024});
const read = path => JSON.parse(fs.readFileSync(path, 'utf8'));
const blob = (ref, file) => git('show', ref + ':' + file);

export function plan(local, incoming, extra, pinned, changed, excluded = []) {
  const byKey = new Map(local.map(item => [item.key, item]));
  const reserved = new Set([...extra.map(item => item.key), ...excluded]);
  const owners = new Map(local.concat(extra).map(item => [item.fileName.toLowerCase(), item.key]));
  const index = [], imports = [], held = [];
  for (const item of incoming) {
    assert.equal(typeof item.key, 'string');
    assert.equal(typeof item.fileName, 'string');
    assert.match(item.fileName, /^[a-zA-Z0-9_-]+\.js$/);
    if (reserved.has(item.key)) continue;
    assert(!index.some(x => x.key === item.key), 'Duplicate key: ' + item.key);
    const current = byKey.get(item.key);
    const name = item.fileName.toLowerCase();
    const owner = owners.get(name);
    assert(!owner || owner === item.key, 'Filename collision: ' + name);
    owners.set(name, item.key);
    if (current && (pinned.includes(item.key) || changed(current))) {
      index.push(current);
      held.push(current);
    } else {
      index.push(item);
      imports.push(item);
    }
    byKey.delete(item.key);
  }
  // Upstream deletions require review, never silently drop an installed source.
  for (const item of byKey.values()) {
    if (!reserved.has(item.key)) {
      held.push(item);
      index.push(item);
    }
  }
  return {index, imports, held};
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const stateFile = 'scripts/upstream.json';
  const state = read(stateFile);
  const next = git('rev-parse', 'upstream/main').toString().trim();
  git('merge-base', '--is-ancestor', state.revision, next);
  const previous = JSON.parse(blob(state.revision, 'index.json'));
  const local = read('index.json');
  const incoming = JSON.parse(blob(next, 'index.json'));
  const extra = read('index_extra.json');
  const {index, imports, held} = plan(local, incoming, extra, state.pinned, item => {
    const before = previous.find(old => old.key === item.key);
    return before?.fileName !== item.fileName ||
      !blob('HEAD', item.fileName).equals(blob(state.revision, item.fileName));
  }, state.excluded);
  for (const item of held) {
    const remote = incoming.find(x => x.key === item.key);
    const before = previous.find(x => x.key === item.key);
    if (!remote || remote.fileName !== before?.fileName ||
        !blob(next, remote.fileName).equals(blob(state.revision, before.fileName))) {
      console.warn('::warning::Kept local source, review upstream change: ' + item.fileName);
    }
  }
  for (const item of imports) {
    const file = item.fileName;
    if (fs.existsSync(file)) {
      assert(fs.lstatSync(file).isFile() && local.some(x => x.fileName === file && x.key === item.key),
        'Cannot replace unrelated file: ' + file);
    }
    const bytes = blob(next, file);
    const version = bytes.toString().match(/^\s*version\s*=\s*["']([^"']+)["']/m)?.[1];
    const current = local.find(x => x.key === item.key);
    if (current && version && current.version.localeCompare(version, 'en', {numeric:true}) > 0)
      throw Error('Refusing downgrade: ' + file);
    fs.writeFileSync(file, bytes);
  }
  fs.writeFileSync(process.argv[2], JSON.stringify(index));
  fs.writeFileSync(stateFile, JSON.stringify({...state, revision: next}, null, 2) + '\n');
}
