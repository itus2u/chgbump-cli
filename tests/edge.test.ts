import test from 'node:test';
import assert from 'node:assert/strict';

import { applySection, parseConventional, renderSection } from '../src/chgbump.ts';

test('non-conventional titles land under Other', () => {
  const entry = parseConventional('tweak the release notes');
  assert.equal(entry?.kind, 'other');
  const section = renderSection(entry ? [entry] : [], 'v1.3.0', '2025-03-04');
  assert.match(section, /### Other/);
});

test('applySection appends when no version heading exists', () => {
  const next = applySection('# Changelog\n', '## [Unreleased] - 2025-03-04\n\n- new\n');
  assert.ok(next.startsWith('# Changelog\n\n## [Unreleased]'));
});
