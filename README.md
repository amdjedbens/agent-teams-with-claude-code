# agent-teams-with-claude-code

A working example of a **Claude Code agent team** — a lead subagent that coordinates four specialist teammates to review a pull request from multiple angles in parallel.

Companion repo to the blog post: *From Subagent to Workforce: A Practical Guide to Building Agent Teams in Claude Code*.

> **What this is:** a reference you can clone, run, and adapt.
> **What this is not:** a framework, a plugin, or production software. It's five Markdown files and a `settings.json`.

---

## The team

One lead, four teammates. Each has a narrow role, a strict output contract, and a scoped tool list.

| Agent | Role | Model | Why this model |
|---|---|---|---|
| `pr-shepherd` | Lead — reads the diff, delegates, synthesizes one report | `opus` | Orchestration + synthesis benefits from the stronger reasoner |
| `code-auditor` | Reviews changed code for correctness and clarity | `sonnet` | Structured review, bounded scope — Sonnet is the sweet spot |
| `test-scout` | Checks whether changed lines have test coverage | `sonnet` | Mixed reasoning + tool use |
| `changelog-scribe` | Drafts a user-facing changelog entry | `haiku` | Formatting + compression, no heavy reasoning |
| `doc-sync` | Flags docs that reference changed symbols and will rot | `haiku` | Grep + summarize |

Model choice is cost-per-job, not prestige. Don't default everything to Opus.

---

## Layout

```
.
├── .claude/
│   ├── settings.json               # Permissions + team config
│   └── agents/
│       ├── pr-shepherd.md          # Lead
│       ├── code-auditor.md         # Teammate
│       ├── test-scout.md           # Teammate
│       ├── changelog-scribe.md     # Teammate
│       └── doc-sync.md             # Teammate
├── LICENSE
└── README.md
```

---

## Quickstart

1. **Clone into any repo you want to review PRs on** — or use this one:
   ```bash
   git clone git@github.com:amdjedbens/agent-teams-with-claude-code.git
   cd agent-teams-with-claude-code
   ```

2. **Ensure Claude Code is installed** and you're authenticated:
   ```bash
   claude --version
   ```

3. **Run the lead** against a PR number or a diff:
   ```bash
   claude
   > @pr-shepherd review PR 42
   ```

   Or headless (e.g. from CI):
   ```bash
   claude -p "@pr-shepherd review the diff in $GITHUB_REF" \
     --output-format json > review.json
   ```

The lead will spawn the four teammates **in parallel**, wait for all of them, and print one consolidated report.

---

## How it works

```
           you
            │
            ▼
     ┌──────────────┐
     │ pr-shepherd  │  ── reads diff, delegates
     └──────┬───────┘
            │  (parallel)
   ┌────────┼────────┬──────────────┐
   ▼        ▼        ▼              ▼
 code-   test-   changelog-     doc-sync
 auditor scout   scribe
   │        │        │              │
   └────────┴────────┴──────────────┘
            │
            ▼
      consolidated report
```

Each teammate runs in its own fresh context. Nothing bleeds between them, and nothing bleeds into your main conversation.

---

## Adapting it

The skeleton — **lead + narrow teammates + strict output contract + scoped permissions** — generalizes. Swap the teammates and the same shape runs:

| Use case | Lead | Teammates |
|---|---|---|
| Release cut | `release-captain` | changelog-writer, migration-scanner, deploy-checklist |
| Incident debrief | `postmortem-lead` | timeline-builder, log-summarizer, action-extractor |
| Docs refresh | `docs-editor` | link-checker, example-runner, readability-reviewer |

Keep each teammate's role smaller than feels right. Overlap produces duplicate findings; the lead has nothing to synthesize.

---

## Pitfalls worth knowing

1. **Context bloat in the lead.** The lead orchestrates; it does not read every file. Hand files to the teammates who need them.
2. **Overlapping roles.** State the boundary in the prompt: *"You do X. You do NOT do Y — that's `<other-agent>`'s job."*
3. **Loose output contracts.** "Return findings" produces prose. Force a table schema.
4. **Silent fabrication.** Fresh-context agents will invent a function. Require every finding to quote the diff line it came from.
5. **Faking coordination.** Use the real team infra (`team_name`, `SendMessage`, `TaskCreate`). Anything else is a pantomime.

---

## References

- [Subagents — Claude Code docs](https://docs.claude.com/en/docs/claude-code/sub-agents)
- [Hooks — Claude Code docs](https://docs.claude.com/en/docs/claude-code/hooks)
- [Settings — Claude Code docs](https://docs.claude.com/en/docs/claude-code/settings)
- [MCP servers — Claude Code docs](https://docs.claude.com/en/docs/claude-code/mcp)
- [Claude Agent SDK](https://docs.claude.com/en/docs/claude-code/sdk)

---

## License

MIT — see [LICENSE](LICENSE).
