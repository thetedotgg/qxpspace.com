# qxp agent workflow pack

The files behind https://qxpspace.com/explore/ — how Jakub Sládek's AI workflow actually runs,
as a kit you can copy and adapt.

## What's inside

| File | What it is |
|---|---|
| `LICENSE` | MIT — copy, adapt and share, keep the notice |
| `docs/workflow.md` | How the work runs: roles, the path of a change, stop lines |
| `docs/coolify-setup.md` | A generic guide to your own Coolify server, with noindex previews kept apart from production |
| `docs/setup-prompts.md` | Four prompts to install Claude Code, T3 Code and Grok Bot and connect them |
| `skills/t3-code-terminal-operation/SKILL.md` | Driving T3 Code from a terminal, plus launch-brief and follow-up templates |
| `skills/review-with-a-critic/SKILL.md` | Independent review by a second model; the author fixes, the fix is re-checked |
| `skills/verify-a-deployment/SKILL.md` | Verify the live address, not the claim |
| `templates/brief.md` | The brief every task starts from |
| `templates/skill-skeleton.md` | The bare shape of a `SKILL.md` |

The two review/verify skills and both templates are English versions of the templates published with
the AIDHD channel (in Czech).

## How to use it

1. Read `docs/workflow.md` and `docs/coolify-setup.md` first, then adapt the process to your own setup.
2. Copy the folders under `skills/` into your agent's skill directory — for Claude Code that is
   `~/.claude/skills/<skill-name>/SKILL.md` (personal) or `.claude/skills/` in a project.
3. Replace every `<placeholder>` with your own values. Keep secrets out of skills, briefs and chat.

## What is deliberately not here

- keys, tokens, passwords, server addresses, internal hostnames and paths
- private names, accounts and machine identifiers
- built-in skills that ship with the assistant apps (they belong to their makers)

Before publishing, the pack was scanned with gitleaks and trufflehog and checked by hand for e-mails,
IP addresses, tokens, internal domains and names.

## License

MIT — see `LICENSE`. Copyright (c) 2026 Jakub Sládek. Use it, change it, ship it; keep the
copyright and permission notice in copies.
