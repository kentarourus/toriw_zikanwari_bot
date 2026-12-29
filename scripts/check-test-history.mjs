// Check the actual files in the Pages artifact, including on data-only deployments.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';

const dir = 'dist/test/history/releases';
const read = path => readFileSync(path, 'utf8');
const releases = JSON.parse(read(dir + '/index.json'));
assert.ok(Array.isArray(releases) && releases.length, 'The test version list is empty');
const known = new Set(Object.keys(JSON.parse(read('scripts/test-history-notes.json'))));
const seen = new Set();
for (const [index, release] of releases.entries()) {
  const {sha, version, preview, title} = release;
  assert.equal(version, releases.length - index, 'Unexpected test version number');
  assert.match(sha, /^[0-9a-f]{40}$/);
  assert.ok(!seen.has(sha) && title, 'Duplicate release or missing title: ' + sha);
  seen.add(sha);
  known.delete(sha.slice(0, 8));
  assert.match(preview, /^[0-9a-f]{24}$/);
  const payload = read(dir + '/' + preview + '.json');
  const id = createHash('sha256').update(payload).digest('hex').slice(0, 24);
  assert.equal(id, preview, 'Incorrect preview file for version ' + version);
  assert.match(JSON.parse(payload).html, /<html\b/i);
}
assert.equal(known.size, 0, 'Missing versions with release notes: ' + [...known].join(', '));
console.log('Verified ' + releases.length + ' test history entries and their previews.');
