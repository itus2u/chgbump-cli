#!/usr/bin/env node
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

type CommitKind = 'feat' | 'fix' | 'perf' | 'refactor' | 'docs' | 'test' | 'chore' | 'build' | 'ci' | 'other';

interface CommitEntry {
  kind: CommitKind;
  scope?: string;
  title: string;
  breaking: boolean;
}

interface Options {
  file: string;
  since: string;
  version: string;
  dryRun: boolean;
  stdin: boolean;
  help: boolean;
}

const KIND_LABELS: Record<CommitKind, string> = {
  feat: 'Features',
  fix: 'Bug Fixes',
  perf: 'Performance',
  refactor: 'Refactoring',
  docs: 'Documentation',
  test: 'Tests',
  chore: 'Chores',
  build: 'Build',
  ci: 'CI',
  other: 'Other',
};

const KIND_ORDER: CommitKind[] = ['feat', 'fix', 'perf', 'refactor', 'docs', 'test', 'chore', 'build', 'ci', 'other'];

const USAGE = `usage: chgbump CHANGELOG.md --since TAG [options]

options:
  --since TAG      git revision to start after (required)
  --version NAME   heading for the new section (default: Unreleased)
  --stdin          read commit subjects from stdin instead of git log
  --dry-run        print the updated changelog without writing
  -h, --help       show this message`;

export function parseArgs(argv: string[]): Options {
  const options: Options = { file: '', since: '', version: '', dryRun: false, stdin: false, help: false };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '-h' || arg === '--help') {
      options.help = true;
      continue;
    }
    if (arg === '--dry-run') {
      options.dryRun = true;
      continue;
    }
    if (arg === '--stdin') {
      options.stdin = true;
      continue;
    }
    if (arg === '--since' || arg === '--version') {
      const value = argv[i + 1];
      if (!value || value.startsWith('-')) throw new Error(`${arg} needs a value`);
      if (arg === '--since') options.since = value;
      else options.version = value;
      i += 1;
      continue;
    }
    if (arg.startsWith('--since=')) {
      options.since = arg.slice('--since='.length);
      continue;
    }
    if (arg.startsWith('--version=')) {
      options.version = arg.slice('--version='.length);
      continue;
    }
    if (arg.startsWith('-')) throw new Error(`unknown flag: ${arg}`);
    if (!options.file) {
      options.file = arg;
      continue;
    }
    throw new Error(`unexpected argument: ${arg}`);
  }
  return options;
}

function normalizeKind(raw: string): CommitKind {
  const known: CommitKind[] = ['feat', 'fix', 'perf', 'refactor', 'docs', 'test', 'chore', 'build', 'ci'];
  const value = raw.toLowerCase() as CommitKind;
  return known.includes(value) ? value : 'other';
}

export function parseConventional(title: string): CommitEntry | null {
  const cleaned = title.trim().replace(/\.$/, '');
  if (!cleaned || /^merge\b/i.test(cleaned)) return null;
  const match = cleaned.match(/^([a-z]+)(?:\(([^)]+)\))?(!)?:\s+(.+)$/i);
  if (!match) return { kind: 'other', title: cleaned, breaking: false };
  const rawKind = match[1];
  const scope = match[2];
  const bang = match[3];
  const subject = match[4].trim();
  return { kind: normalizeKind(rawKind), scope, title: subject, breaking: Boolean(bang) };
}

export function renderSection(entries: CommitEntry[], version: string, date: string): string {
  const groups = new Map<CommitKind, CommitEntry[]>();
  for (const entry of entries) {
    const bucket = groups.get(entry.kind);
    if (bucket) bucket.push(entry);
    else groups.set(entry.kind, [entry]);
  }
  const lines: string[] = [`## [${version}] - ${date}`, ''];
  for (const kind of KIND_ORDER) {
    const items = groups.get(kind);
    if (!items || items.length === 0) continue;
    lines.push(`### ${KIND_LABELS[kind]}`, '');
    for (const item of items) {
      const prefix = item.scope ? `**${item.scope}:** ` : '';
      const marker = item.breaking ? ' **BREAKING**' : '';
      lines.push(`- ${prefix}${item.title}${marker}`);
    }
    lines.push('');
  }
  while (lines.length > 0 && lines[lines.length - 1] === '') lines.pop();
  return `${lines.join('\n')}\n`;
}

export function applySection(changelog: string, section: string): string {
  const base = changelog.endsWith('\n') ? changelog : `${changelog}\n`;
  const lines = base.split('\n');
  const index = lines.findIndex((line) => /^##\s+/.test(line));
  const cleanSection = section.trimEnd();
  if (index === -1) return `${base.trimEnd()}\n\n${cleanSection}\n`;
  const head = lines.slice(0, index).join('\n').trimEnd();
  const tail = lines.slice(index).join('\n').trimEnd();
  return `${head}\n\n${cleanSection}\n\n${tail}\n`;
}

function formatDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function readTitlesFromStdin(): string[] {
  return readFileSync(0, 'utf8')
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
}

function readTitlesFromGit(since: string): string[] {
  const output = execFileSync('git', ['log', `${since}..HEAD`, '--pretty=format:%s'], { encoding: 'utf8' });
  return output
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
}

export function bump(options: Options, date: Date = new Date()): string {
  if (!options.file) throw new Error('CHANGELOG path is required');
  if (!options.since) throw new Error('--since is required');
  const titles = options.stdin ? readTitlesFromStdin() : readTitlesFromGit(options.since);
  const entries: CommitEntry[] = [];
  for (const title of titles) {
    const entry = parseConventional(title);
    if (entry) entries.push(entry);
  }
  const version = options.version || 'Unreleased';
  const section = renderSection(entries, version, formatDate(date));
  const current = readFileSync(options.file, 'utf8');
  const next = applySection(current, section);
  if (!options.dryRun) writeFileSync(options.file, next, 'utf8');
  return next;
}

export function main(argv: string[] = process.argv.slice(2)): number {
  try {
    const options = parseArgs(argv);
    if (options.help) {
      console.log(USAGE);
      return 0;
    }
    const next = bump(options);
    if (options.dryRun) process.stdout.write(next);
    else console.log(`updated ${options.file}`);
    return 0;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error(`chgbump: ${message}`);
    return 1;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exitCode = main();
}
