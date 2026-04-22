# Tests

Structural validation for the PR Shepherd agent team. Zero dependencies — runs with plain Node.

## Run

```bash
npm test
# or
node tests/validate-agents.js
```

Exits `0` on pass, `1` on any failure.

## What gets checked

| Check | Why it matters |
|---|---|
| `settings.json` parses as valid JSON | A broken settings file silently blocks permissions |
| `permissions.deny` blocks `git push` and `gh pr merge` | A review team should never be able to ship |
| `agents.enabled` is `true` | Teams don't work without this flag |
| Every agent file has frontmatter starting with `---` | Malformed files are ignored by Claude Code — silently |
| `name` field matches the filename | Invocation by `@name` breaks otherwise |
| `model` is one of `opus`/`sonnet`/`haiku` | Typos fail loudly on first run |
| Every tool in `tools:` is a known Claude Code tool | Unknown tool names are dropped without warning |
| All five agents share `team_name: pr-shepherd` | Team infra requires exact string match |
| Every agent's system prompt is ≥ 300 chars | Fresh-context agents need detail; thin prompts underperform |
| Every agent declares an `## Output` section | Strict output contracts are what make team synthesis work |
| Lead has the `Agent` tool; teammates do not | Prevents teammates from recursively delegating |
| No duplicate agent names | First match wins — silent conflicts are the worst kind |

## Fixtures

`fixtures/sample.diff` — a realistic synthetic diff you can feed to the shepherd manually to test the end-to-end flow:

```bash
claude -p "@pr-shepherd review this diff:

$(cat tests/fixtures/sample.diff)"
```

## Adding a new teammate

1. Create `.claude/agents/<name>.md` with the same frontmatter shape.
2. Add `<name>` to `EXPECTED_TEAMMATES` in `tests/validate-agents.js`.
3. Add delegation logic to `pr-shepherd.md`.
4. Run `npm test` — the validator will fail fast on anything you missed.
