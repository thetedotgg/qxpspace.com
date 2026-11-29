---
name: T3 Code terminal operation
description: >-
  When you need to run coding work through T3 Code (pingdotgg/t3code) or its
  agent providers on a user's computer using only a terminal, including Windows
  setups where the T3 server runs inside WSL, and when writing launch briefs or
  follow-up messages for T3 threads.
---
# Operating T3 Code from a terminal

T3 Code is a Node WebSocket server that wraps provider CLIs (Claude Code, Codex, Grok…) and serves desktop/web/mobile clients. Default port 3773. Docs: github.com/pingdotgg/t3code (README, AGENTS.md, docs/user/install.md, docs/user/outside-agents.md).

## 1. Discover the setup (read-only, batched)
- Find the desktop app and version (Windows: `%LOCALAPPDATA%\Programs\t3code`).
- Read `~/.t3/userdata/desktop-settings.json`: if `wslBackendEnabled`/`wslOnly` is true, the real server, data and agent CLIs live inside WSL; the Windows `~/.t3` is a stale client copy. Run everything via `wsl.exe -d <distro> ...`.
- `~/.t3/userdata/server-runtime.json` (on the server side) gives pid/port/origin. The server's `t3` binary path changes per app update; resolve it from that pid.
- Health: `GET http://127.0.0.1:3773/.well-known/t3/environment`.
- Check which providers are installed and authenticated (`claude --version`, `codex --version`, etc. on the server side).
- Check for running threads and never interrupt them.

## 2. Pick a control path
1. **Direct provider CLI in the project folder** (no T3 thread is created, works immediately):
   - `claude -p --output-format json --permission-mode acceptEdits` with the prompt on stdin.
   - `codex exec ...` (needs `codex login` first). Check flags with `--help`.
2. **Official MCP** at `<server>/mcp` (tools `t3_thread_launch`, `t3_thread_send`, `t3_thread_wait`, `t3_thread_read`, `t3_thread_list`, `t3_project_*`). Once connected, drive it with `claude -p` whose prompt tells Claude to use the `t3` MCP tools (e.g. launch a thread in project X, then wait and read). Check `claude mcp list` shows `t3 ... Connected` first. Login lasts ~30 days.
3. **Community CLIs** (only with user consent): `npx --yes @bvdm/t3code-cli@<ver> --json handover --stdin --checkout current --provider claudeAgent --permission auto-accept-edits --wait`, then `threads send --thread <id> --stdin --if-busy queue --wait` / `threads read` / `threads wait`. Run inside the server environment so it finds the server's `t3`.

The official `t3` CLI (`serve, app, pair, auth, project add|remove|rename, connect, doctor, service, update`) cannot send messages to threads.

## 3. Connecting the official MCP (Claude Code)
1. `claude mcp add --scope user --transport http t3 http://127.0.0.1:3773/mcp`
2. `claude mcp login t3` refuses to run without a TTY, and in a new folder it first shows an interactive trust prompt. Workaround that worked: in an empty temp folder, write a script
   `{ sleep 6; printf '\033[B'; sleep 1; printf '\r'; sleep 900; } | script -qfc "claude mcp login t3" log.txt`
   (arrow-down + Enter answers the trust prompt for the empty folder), run it as a background command so it keeps listening on its localhost callback port, then read its output for the authorize URL.
3. Give the user the authorize URL. They need a pairing code: in T3 Code Settings, on the environment card, the **Create link** button next to "Authorized clients".
4. When the user confirms, check the output for `Authenticated with "t3"` and `claude mcp list` for `Connected`, then stop the background process (by its PID) and delete the temp folder.

## 4. Windows PowerShell gotchas
- PowerShell 5: no `||`/`&&`; it strips double quotes from native args, so `bash -lc '..."..."...'` breaks. Pass prompts on stdin: `'prompt' | wsl.exe -d Ubuntu --cd /path -- bash -lc 'claude -p ...'`.
- For anything with quotes or multiple lines, use a here-string piped to bash: `$s = @'...'@; ($s -replace "`r","") | wsl.exe -d Ubuntu -- bash -l -s`.
- Set `$OutputEncoding=[System.Text.UTF8Encoding]::new($false)` for non-ASCII prompts. For non-ASCII brief files, write bytes from base64 (`[IO.File]::WriteAllBytes`) and verify them on the server side.
- `$VAR` inside a command string may be expanded by PowerShell before WSL sees it; use literal paths.

## 5. Safety rules
- Never open the live `statev2.sqlite` for writing, start a second server, run `t3 doctor` against a live install, or kill processes by name broadly (target exact PIDs or your own command lines only).
- Never mint auth sessions/tokens (`t3 auth session issue`) or read pairing codes without explicit user consent; pairing links are password-equivalent, especially with T3 Connect (remote) on.
- A command accepted by T3 is only recorded; always follow with wait/read and verify (git diff, tests).
- After edits: `git status`, `git diff`, run tests, report results. Don't commit or push without the user's OK.

## 6. Writing launch briefs and follow-ups
Principles (after the video "Your prompts kinda suck"): ask for the outcome, not the implementation; put the whole workflow in one prompt (facts, ordered steps, stop points); say delegation in plain words; move rules you repeat into the project's AGENTS.md/CLAUDE.md instead of every brief; let threads run unattended up to a clear STOP; when something fails, ask the agent why before telling it to continue. Write the brief in the user's language.

### Launch brief template
```
Task from <user>: <one sentence: the outcome wanted>.
Why / context: <1–2 sentences: what it is for, for whom>.

Facts:
- Project: <path>, base branch <main>, work on branch <name>.
- State: main checkout has ~<N> uncommitted changes (never discard).
- Related: <infra docs, other repos, domains>.

Goals (outcome + done when):
1. <goal> – done when: <checkable criterion>. Suggestions (not required): <tools/formats>.
Hard requirements from the user: <e.g. bilingual, fast on old phones>.

Order of work:
0. List the tools and access you have (gh, deploy, screenshots, …) and what is missing.
1. Read and describe uncommitted changes and current state.
2. Analysis and plan.
3. Safe changes on your branch, with tests.
4. Review by <reviewer model>, address findings, then PR.
STOP – do NOT without the user's approval: <publish / DNS / production deploy / store upload / payments>. Prepare everything so it ships in one step.

Delegation: main agent <model, effort>. Independent parts (<a>, <b>, <c>) may run in parallel via delegates. <Reviewer>: reviews code, texts and design before the PR.
(Standard rules – no force-push, discard nothing, previews mobile+desktop – per AGENTS.md.)

Final report sections: 1) Done 2) Check results (tests, audits) 3) Links (PR, previews) 4) What needs approval (exact list) 5) Risks / open questions 6) What was missing in this brief or the environment (ideas for AGENTS.md / this skill).
```

### Follow-up: forwarding the user's decisions
```
User's decisions:
1. <decision> → now do: <concrete step>.
2. <decision> → <step>; <what still waits for approval>.
Everything else unchanged. Confirm the plan in one sentence before starting; report in the same structure when done.
```

### Follow-up: thread stopped or stuck
```
Before you continue: why did you stop, what is blocking you, and what would help (tool, access, info)? Then continue where you left off and stop only at the STOP points.
```
A plain "continue where you left off" is fine when the thread only hit a limit or ran out of turns.
