# How the work actually runs

This describes a real operating pattern: a small team of AI assistants, a human owner who approves anything public, and a strict split between preview and production. It is written so you can copy the idea without copying anyone’s private infrastructure.

## Roles

- **Owner** — sets the goal, answers questions, and is the only one who approves production deploys, payments, DNS changes, and messages sent in their name.
- **Coordinator** — talks with the owner, turns a request into a brief, and does not silently publish.
- **Dispatcher** — runs work on the owner’s computer: starts coding threads, checks that results really landed on disk or on a URL, and keeps a written queue.
- **Implementer (T3 Code)** — a coding agent (typically Claude Opus) in a repository worktree, on a feature branch, with a clear stop line.
- **Critics** — a second model (Fable) and an independent reviewer (Astra / Codex) look at the same preview without sharing a verdict in advance.
- **Voice notes** — when the source is a spoken message, it is transcribed first; wording that must stay literal is pasted as-is, then implemented.

## The path of a change

1. **Brief** — outcome, facts, hard limits, and a “done when” check. The implementer is told the model and effort explicitly.
2. **Branch, never silent production** — work happens on a new branch. The main branch and the live production service are left untouched until the owner says otherwise.
3. **Preview** — a separate staging service or hostname, marked `noindex`, used to look at the real site. DNS for a fresh preview should reuse an existing wildcard where possible, rather than inventing records.
4. **Verify** — not just “the agent said it is done”. Check git, tests, the live preview, and that production still has the same content (status code and a checksum). Desktop and a narrow phone width (for example 1280 and 390 px) are both looked at.
5. **Critique** — Fable and Astra review the preview. Blocking issues are fixed and the preview is checked again until both pass without blocking reservations.
6. **Approval** — only then is a production deploy prepared. The write-up says exactly which service, branch, and commands would be used, including any special paths (for example `/.well-known/`) that a new site must not overwrite.
7. **Stop lines** — even with broad local permissions, the agents must not delete data, merge to main, change DNS, buy anything, or send mail to third parties unless the owner approved that exact step.

## Skills

Skills are short instruction files the assistants load before a kind of task (how to launch a coding thread, how to get an independent review, how to verify a deploy, and so on). The copies in this pack are sanitized for sharing: secrets, private identifiers, and third-party personal names have been removed or replaced. They are a starting kit, not a dump of a live machine. Built-in skills that ship with the assistant apps themselves are not included; they belong to their makers.

## What this is not

- It is not a promise that every step is fully automatic.
- It is not permission to run other people’s production systems.
- It does not include server addresses, accounts, or keys.
