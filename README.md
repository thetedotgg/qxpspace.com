# qxp space — `qxpspace.com`

Jakub Sládek's personal **digital dimension** for the **qxp** brand — global, in English.
PlayStation jewel-case × psychedelic CRT/VHS glitch, an audio-reactive visualizer
wired to a 60-minute space-funk mix, a PS-menu hub of links, an honest look at how
the AI agent workflow runs, and the portfolio.

> Experience the Unknown. — `33.0°N · 110.1°W`

## The experience

- **PRESS START gate + disc selector** — browsers block audio before a user gesture,
  so the site opens on a PlayStation-style splash. ◄ ► (or ←/→) switch discs:
  **qxp** (home) → **Explore** → **Portfolio**. The click unlocks the `AudioContext`,
  starts the music and fires a glitch "boot" transition.
- **Glitch hero** — `WELCOME TO qxp space` with RGB channel-split, the cover art
  rendered to a canvas with chromatic aberration + datamosh slices, framed as a qxp
  jewel case.
- **Audio-reactive layer** — a Web Audio `AnalyserNode` drives glitch intensity, the
  starfield and CSS custom properties (`--bass`, `--level`, `--glitch`).
- **Signals hub** — **YouTube** `@officialAIDHD`, **Twitch** `thetedotgg`,
  **GitHub** `thetedotgg`.
- **Explore** (`/explore/`) — an animated `pipeline.map` of one real task (voice note →
  brief → T3 Code thread → Claude Code → helpers → noindex preview → verify → critics →
  human approval), the step-by-step path, the crew, the stop lines, and a sanitized
  skills pack (`public/explore/pack/`, zipped by `bun run pack`), MIT-licensed — see
  `public/explore/pack/LICENSE`.
- **Portfolio** (`/portfolio/`) and **Privacy** (`/privacy/`) share the same shell;
  in-app links are soft navigations, so the music never stops.
- **Mobile + a11y** — effects scale down on small screens and everything respects
  `prefers-reduced-motion` (the Explore map then shows fully lit with a play button).

## Privacy by construction

- No cookies, analytics, ads or embedded third-party players.
- Fonts (Orbitron, VT323 — OFL-1.1) are self-hosted via `@fontsource`.
- The only client-side storage is `qxp:volume` in **sessionStorage**, written only
  after the visitor moves the volume slider.
- No backend and no third-party calls from the browser; `/api/` is 404.

## Tech stack

- **Vite** + **TypeScript** (vanilla — no framework), **Tailwind CSS v4** + custom CSS
- **Web Audio API** (`AnalyserNode`) for the reactive visualizer
- **Bun** as package manager / runtime
- **Docker + nginx** serving the static `dist/`

## Develop

```bash
bun install
bun run dev            # http://localhost:5173
bun run build          # type-checks (tsc) then builds to dist/
bun run build:preview  # same, but every page gets <meta name="robots" content="noindex">
bun run pack           # rebuild public/explore/qxp-agent-workflow-pack.zip from public/explore/pack/
```

## Assets

- `public/cover.png` — the jewel-case cover art.
- `public/audio/playlist.mp3` — the soundtrack (~57 MB, committed so the Docker image
  serves it). Swap this file to change the music.

## Deploy

Multi-stage build (Bun → static `dist/` → nginx):

```bash
docker build -t qxpspace .
docker run --rm -p 8080:80 qxpspace   # http://localhost:8080
```

`nginx.conf` adds gzip, long-cache for hashed assets, range requests for the audio,
security headers on every location (`nginx-headers.conf`), `/healthz`, `/version.json`
and an SPA fallback — except `/.well-known/matrix/*`, which gets a JSON 404 so it can
never be answered by the HTML shell (in production that path is routed to the Matrix
service before this container). On Coolify, point a build pack at the `Dockerfile` and
map port `80`.

**Test preview (noindex):** `--build-arg NOINDEX=true` adds the robots meta tag, an
`X-Robots-Tag` header and a disallow-all `robots.txt`. `deploy/release.sh` ships the
current commit to a separate Coolify service (see `deploy/preview.env.example`); it
never touches the production service or DNS.

## License

Only the skills pack in `public/explore/pack/` (and the zip built from it) is licensed,
under MIT. The rest of the site — code, texts, `public/cover.png` and
`public/audio/playlist.mp3` — is not covered by that license; the cover art and the mix
are third-party works (see Credits).

## Credits

Music and visual inspiration: [The Funkyverse](https://www.youtube.com/@thefunkyverse24) —
the mix is [“This playlist came from another timeline”](https://www.youtube.com/watch?v=Z0f1szlfFYk)
on YouTube. Go show them some love.

A **qxp** production · Experience the Unknown.
