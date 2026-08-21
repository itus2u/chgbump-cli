import test from 'node:test';
import assert from 'node:assert/strict';

import { applySection, parseArgs, parseConventional, renderSection } from '../src/chgbump.ts';

test('parseArgs accepts the documented flags', () => {
  const options = parseArgs(['CHANGELOG.md', '--since', 'v1.2.0', '--version', 'v1.3.0', '--dry-run']);
  assert.equal(options.file, 'CHANGELOG.md');
  assert.equal(options.since, 'v1.2.0');
  assert.equal(options.version, 'v1.3.0');
  assert.equal(options.dryRun, true);
  assert.equal(options.stdin, false);
});

test('parseArgs rejects a flag without a value', () => {
  assert.throws(() => parseArgs(['--since']), /needs a value/);
});

test('parseConventional keeps scope and breaking marker', () => {
  assert.deepEqual(parseConventional('feat(api): add audit endpoint'), {
    kind: 'feat',
    scope: 'api',
    title: 'add audit endpoint',
    breaking: false,
  });
  assert.equal(parseConventional('fix!: handle empty env')?.breaking, true);
  assert.equal(parseConventional('docs: note rotation')?.kind, 'docs');
});

test('parseConventional skips merge commits', () => {
  assert.equal(parseConventional("Merge branch 'main'"), null);
});

test('renderSection groups commits in a stable order', () => {
  const section = renderSection(
    [
      { kind: 'docs', title: 'note rotation', breaking: false },
      { kind: 'feat', scope: 'api', title: 'add audit endpoint', breaking: false },
      { kind: 'fix', title: 'handle empty env', breaking: true },
    ],
    'v1.3.0',
    '2025-03-04',
  );
  assert.match(section, /^## \[v1\.3\.0\] - 2025-03-04/m);
  assert.ok(section.indexOf('### Features') < section.indexOf('### Bug Fixes'));
  assert.match(section, /\*\*api:\*\* add audit endpoint/);
  assert.match(section, /handle empty env \*\*BREAKING\*\*/);
});

test('applySection inserts before the newest version', () => {
  const changelog = '# Changelog\n\nAll notable changes.\n\n## [v1.2.0] - 2025-01-01\n\n- old entry\n';
  const section = '## [v1.3.0] - 2025-03-04\n\n### Features\n\n- add audit endpoint\n';
  const next = applySection(changelog, section);
  assert.ok(next.indexOf('## [v1.3.0]') < next.indexOf('## [v1.2.0]'));
  assert.ok(next.startsWith('# Changelog\n\nAll notable changes.'));
});
