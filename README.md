# chgbump-cli

chgbump-cli turns conventional commit subjects into a dated changelog section. It reads `git log` after a tag, groups titles by type, and inserts the section above the newest entry in an existing changelog.

## Quick start

```sh
node --experimental-strip-types src/chgbump.ts CHANGELOG.md --since v1.2.0 --version v1.3.0
```

Preview the result without touching the file:

```sh
node --experimental-strip-types src/chgbump.ts CHANGELOG.md --since v1.2.0 --dry-run
```

## Flags

| Flag | Required | Description |
| --- | --- | --- |
| `--since TAG` | yes | Git revision that bounds the commit range, e.g. `v1.2.0`. |
| `--version NAME` | no | Heading for the new section. Defaults to `Unreleased`. |
| `--stdin` | no | Read commit subjects from standard input instead of `git log`. |
| `--dry-run` | no | Print the updated changelog to stdout and leave the file alone. |
| `-h`, `--help` | no | Print usage and exit. |

## Exit codes

| Code | Meaning |
| --- | --- |
| `0` | Section rendered and written, or preview printed. |
| `1` | Missing input, git failure, or unreadable changelog. |

## Sample

Given these commit subjects:

```text
feat(api): add audit endpoint
fix: handle empty env
perf(cache): skip stale entries
docs: note rotation
```

The inserted section looks like:

```markdown
## [v1.3.0] - 2025-03-04

### Features

- **api:** add audit endpoint

### Bug Fixes

- handle empty env

### Performance

- **cache:** skip stale entries

### Documentation

- note rotation
```

## Development

Run the test suite with Node 22 and no package install:

```sh
node --experimental-strip-types --test tests/*.test.ts
```

The CLI uses only Node built-ins. It expects a changelog with `##` version headings; when none exist it appends the new section at the end.

## Limitations

The tool does not rewrite release links, infer semver bumps, or edit package manifests. `--stdin` is useful in CI when the commit list is already available. See the MIT license for terms.
