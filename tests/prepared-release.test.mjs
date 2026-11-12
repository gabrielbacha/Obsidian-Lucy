import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { prepareRelease } from '../scripts/prepare-release.mjs';
import { publishPrepared } from '../scripts/publish-prepared.mjs';

function fixture(t) {
  const directory = mkdtempSync(join(tmpdir(), 'lucy-prepared-'));
  t.after(() => rmSync(directory, { recursive: true, force: true }));
  writeFileSync(join(directory, 'package.json'), JSON.stringify({ version: '1.0.0' }));
  writeFileSync(join(directory, 'manifest.json'), JSON.stringify({ version: '1.0.0', minAppVersion: '1.0.0' }));
  writeFileSync(join(directory, 'versions.json'), '{}');
  writeFileSync(join(directory, 'theme.css'), '/*\n * Version: 1.0.0\n */\n');
  return directory;
}
test('local preparation updates all version files and does not create a tag', t => {
  const directory = fixture(t);
  assert.deepEqual(prepareRelease(directory), { version: '1.0.1', publication: 'not started', tag: 'not created' });
  assert.equal(JSON.parse(readFileSync(join(directory, 'package.json'), 'utf8')).version, '1.0.1');
  assert.equal(JSON.parse(readFileSync(join(directory, 'manifest.json'), 'utf8')).version, '1.0.1');
});
test('publishing uses the prepared version and refuses a tag on another commit', t => {
  const directory = fixture(t); prepareRelease(directory);
  const calls = []; let tag;
  const git = args => { calls.push(args); if (args[0] === 'status') return ''; if (args[1] === 'HEAD') return 'fixture-head'; if (args[1] === '--verify') { if (tag) return tag; throw new Error('missing'); } if (args[0] === 'tag') tag = 'fixture-head'; return ''; };
  assert.equal(publishPrepared(directory, git).version, '1.0.1');
  assert(calls.some(args => args.join(' ') === 'push origin refs/tags/1.0.1'));
  tag = 'other-head'; assert.throws(() => publishPrepared(directory, git), /different commit/);
});
