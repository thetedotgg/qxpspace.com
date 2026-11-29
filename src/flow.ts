/**
 * flow.ts — the animated "pipeline.map" on /explore.
 *
 * Renders an SVG map of one real task's path (voice note → brief → T3 thread →
 * Claude Code → helpers → noindex preview → verify → critics → fix loop →
 * report → human approval → production) and plays it as a loop: signal packets
 * travel the edges, nodes light up, and a terminal log types what happens.
 *
 * Perf: one rAF loop that only runs while the map is on screen, the tab is
 * visible and playback isn't paused; packets move via transform on a <g>.
 * Two layouts (wide / phone) share the same node + edge ids; the SVG is rebuilt
 * when the breakpoint flips. Reduced motion: the full map is shown lit and the
 * whole log is printed — nothing moves until the visitor presses play.
 */

type Kind = "owner" | "bot" | "t3" | "brain" | "helper" | "ship" | "critic" | "prod";

interface NodeDef {
  id: string;
  label: string;
  sub: string;
  kind: Kind;
  /** wide layout centre + size */
  w: [number, number, number, number];
  /** phone layout centre + size */
  m: [number, number, number, number];
}

interface EdgeDef {
  id: string;
  from: string;
  to: string;
  /** optional hand-routed path per layout (otherwise a smooth curve) */
  dw?: string;
  dm?: string;
  loop?: boolean;
}

interface Stage {
  edges: string[];
  lit: string[];
  log: string;
  status: string;
  ms: number;
}

const NODES: NodeDef[] = [
  { id: "jay", label: "JAY", sub: "voice note", kind: "owner", w: [90, 80, 140, 54], m: [190, 46, 168, 46] },
  { id: "stt", label: "VOICE → TEXT", sub: "transcript", kind: "bot", w: [275, 80, 150, 54], m: [190, 122, 168, 46] },
  { id: "grok", label: "GROK BOT", sub: "coordinator · brief", kind: "bot", w: [470, 80, 160, 54], m: [190, 198, 168, 46] },
  { id: "disp", label: "DISPATCHER", sub: "starts the thread", kind: "bot", w: [668, 80, 158, 54], m: [190, 274, 168, 46] },
  { id: "t3", label: "T3 CODE", sub: "thread + branch", kind: "t3", w: [880, 80, 150, 54], m: [190, 350, 168, 46] },
  { id: "claude", label: "CLAUDE CODE", sub: "plan · split · fix", kind: "brain", w: [880, 270, 160, 58], m: [190, 428, 190, 50] },
  { id: "h1", label: "EXPLORE", sub: "map the code", kind: "helper", w: [655, 196, 132, 42], m: [78, 516, 104, 42] },
  { id: "h2", label: "CODE", sub: "write it", kind: "helper", w: [655, 270, 132, 42], m: [190, 516, 104, 42] },
  { id: "h3", label: "TESTS", sub: "prove it", kind: "helper", w: [655, 344, 132, 42], m: [302, 516, 104, 42] },
  { id: "prev", label: "PREVIEW", sub: "own host · noindex", kind: "ship", w: [440, 270, 158, 54], m: [190, 604, 168, 46] },
  { id: "verify", label: "VERIFY", sub: "1280 · 390 · checksum", kind: "ship", w: [205, 270, 170, 54], m: [190, 680, 190, 46] },
  { id: "fable", label: "FABLE", sub: "critic", kind: "critic", w: [120, 480, 128, 48], m: [118, 766, 128, 44] },
  { id: "astra", label: "ASTRA", sub: "critic · codex", kind: "critic", w: [290, 480, 128, 48], m: [262, 766, 128, 44] },
  { id: "report", label: "REPORT → JAY", sub: "approve?", kind: "owner", w: [560, 480, 170, 54], m: [190, 852, 190, 46] },
  { id: "prod", label: "PRODUCTION", sub: "only after a yes", kind: "prod", w: [850, 480, 170, 54], m: [190, 936, 190, 46] },
];

const EDGES: EdgeDef[] = [
  { id: "e-jay-stt", from: "jay", to: "stt" },
  { id: "e-stt-grok", from: "stt", to: "grok" },
  { id: "e-grok-disp", from: "grok", to: "disp" },
  { id: "e-disp-t3", from: "disp", to: "t3" },
  { id: "e-t3-claude", from: "t3", to: "claude" },
  { id: "e-claude-h1", from: "claude", to: "h1" },
  { id: "e-claude-h2", from: "claude", to: "h2" },
  { id: "e-claude-h3", from: "claude", to: "h3" },
  { id: "e-h1-prev", from: "h1", to: "prev" },
  { id: "e-h2-prev", from: "h2", to: "prev" },
  { id: "e-h3-prev", from: "h3", to: "prev" },
  { id: "e-prev-verify", from: "prev", to: "verify" },
  { id: "e-verify-fable", from: "verify", to: "fable" },
  { id: "e-verify-astra", from: "verify", to: "astra" },
  {
    id: "e-fix",
    from: "astra",
    to: "claude",
    loop: true,
    dw: "M 354 470 C 470 392, 820 420, 880 299",
    dm: "M 326 766 C 384 766, 384 428, 285 428",
  },
  { id: "e-fable-report", from: "fable", to: "report", dw: "M 120 504 C 120 560, 560 566, 560 507", dm: "M 118 788 C 118 830, 150 852, 95 852" },
  { id: "e-astra-report", from: "astra", to: "report" },
  { id: "e-report-prod", from: "report", to: "prod" },
];

const STAGES: Stage[] = [
  { edges: [], lit: ["jay"], log: "voice note: “update the site, add an Explore page”", status: "voice note", ms: 1500 },
  { edges: ["e-jay-stt"], lit: ["stt"], log: "transcribed · literal wording kept as-is", status: "transcript", ms: 1500 },
  { edges: ["e-stt-grok"], lit: ["grok"], log: "brief: goal · facts · stop lines · done when", status: "brief", ms: 1700 },
  { edges: ["e-grok-disp"], lit: ["disp"], log: "dispatch: new T3 thread · own branch", status: "dispatch", ms: 1500 },
  { edges: ["e-disp-t3"], lit: ["t3"], log: "t3: thread started · model + effort set", status: "thread", ms: 1500 },
  { edges: ["e-t3-claude"], lit: ["claude"], log: "plan: explore → code → tests", status: "plan", ms: 1600 },
  { edges: ["e-claude-h1", "e-claude-h2", "e-claude-h3"], lit: ["h1", "h2", "h3"], log: "helpers working · proof, not “done”", status: "helpers", ms: 1900 },
  { edges: ["e-h1-prev", "e-h2-prev", "e-h3-prev"], lit: ["prev"], log: "preview up · noindex · production untouched", status: "preview", ms: 1700 },
  { edges: ["e-prev-verify"], lit: ["verify"], log: "verify: 1280 + 390 px · prod checksum unchanged", status: "verify", ms: 1700 },
  { edges: ["e-verify-fable", "e-verify-astra"], lit: ["fable", "astra"], log: "critics: fable + astra · verdicts kept apart", status: "critics", ms: 1800 },
  { edges: ["e-fix"], lit: ["claude"], log: "findings → author fixes → critics re-check", status: "fix loop", ms: 2100 },
  { edges: ["e-fable-report", "e-astra-report"], lit: ["report"], log: "report → jay: what passed · what needs a yes", status: "report", ms: 1800 },
  { edges: ["e-report-prod"], lit: ["prod"], log: "jay: approved → production deploy prepared", status: "approved", ms: 2600 },
];

const SVG_NS = "http://www.w3.org/2000/svg";
const WIDE = { w: 1000, h: 580 };
const PHONE = { w: 380, h: 980 };

const el = <K extends keyof SVGElementTagNameMap>(
  tag: K,
  attrs: Record<string, string | number>,
): SVGElementTagNameMap[K] => {
  const n = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, String(v));
  return n;
};

/** Anchor on a node's border facing the target, for auto-routed edges. */
function anchor(a: [number, number, number, number], b: [number, number, number, number]): [number, number] {
  const [ax, ay, aw, ah] = a;
  const [bx, by] = b;
  const dx = bx - ax;
  const dy = by - ay;
  if (Math.abs(dx) * ah > Math.abs(dy) * aw) return [ax + Math.sign(dx) * (aw / 2), ay];
  return [ax, ay + Math.sign(dy) * (ah / 2)];
}

function autoPath(a: [number, number, number, number], b: [number, number, number, number]): string {
  const [x1, y1] = anchor(a, b);
  const [x2, y2] = anchor(b, a);
  const horizontal = Math.abs(x2 - x1) > Math.abs(y2 - y1);
  if (horizontal) {
    const mx = (x1 + x2) / 2;
    return `M ${x1} ${y1} C ${mx} ${y1}, ${mx} ${y2}, ${x2} ${y2}`;
  }
  const my = (y1 + y2) / 2;
  return `M ${x1} ${y1} C ${x1} ${my}, ${x2} ${my}, ${x2} ${y2}`;
}

interface Packet {
  path: SVGPathElement;
  dot: SVGGElement;
  len: number;
  t0: number;
  dur: number;
}

export function mountExploreFlow(root: HTMLElement | null, reducedMotion: boolean): () => void {
  if (!root) return () => {};
  const canvas = root.querySelector<HTMLElement>("#flow-canvas");
  const log = root.querySelector<HTMLOListElement>("#flow-log");
  const status = root.querySelector<HTMLElement>("#flow-status");
  const toggle = root.querySelector<HTMLButtonElement>("#flow-toggle");
  if (!canvas || !log) return () => {};

  const phoneQuery = matchMedia("(max-width: 640px)");
  let svg: SVGSVGElement | null = null;
  let nodeEls = new Map<string, SVGGElement>();
  let edgeEls = new Map<string, SVGPathElement>();
  let packetLayer: SVGGElement | null = null;

  let playing = !reducedMotion;
  let onScreen = false;
  let raf = 0;
  let stageIdx = -1;
  let stageStart = 0;
  let packets: Packet[] = [];
  let typeTimer = 0;
  let holdUntil = 0;

  /* ---------- build ---------- */

  const build = (): void => {
    const phone = phoneQuery.matches;
    const box = phone ? PHONE : WIDE;
    const pos = (n: NodeDef): [number, number, number, number] => (phone ? n.m : n.w);
    const byId = new Map(NODES.map((n) => [n.id, n]));

    svg = el("svg", {
      viewBox: `0 0 ${box.w} ${box.h}`,
      class: `flow-svg ${phone ? "is-phone" : "is-wide"}`,
      role: "img",
      "aria-labelledby": "flow-caption",
      focusable: "false",
    });

    const defs = el("defs", {});
    const grad = el("radialGradient", { id: "flow-dot" });
    grad.append(
      el("stop", { offset: "0%", "stop-color": "#ffffff", "stop-opacity": 1 }),
      el("stop", { offset: "35%", "stop-color": "#00ff9c", "stop-opacity": 0.95 }),
      el("stop", { offset: "100%", "stop-color": "#00ff9c", "stop-opacity": 0 }),
    );
    const gradFix = el("radialGradient", { id: "flow-dot-fix" });
    gradFix.append(
      el("stop", { offset: "0%", "stop-color": "#ffffff", "stop-opacity": 1 }),
      el("stop", { offset: "35%", "stop-color": "#ff2bd6", "stop-opacity": 0.95 }),
      el("stop", { offset: "100%", "stop-color": "#ff2bd6", "stop-opacity": 0 }),
    );
    defs.append(grad, gradFix);
    svg.append(defs);

    // faint HUD grid
    const grid = el("g", { class: "flow-grid" });
    const step = phone ? 38 : 50;
    for (let x = step; x < box.w; x += step) grid.append(el("line", { x1: x, y1: 0, x2: x, y2: box.h }));
    for (let y = step; y < box.h; y += step) grid.append(el("line", { x1: 0, y1: y, x2: box.w, y2: y }));
    svg.append(grid);

    const edgesG = el("g", { class: "flow-edges" });
    edgeEls = new Map();
    for (const e of EDGES) {
      const a = byId.get(e.from);
      const b = byId.get(e.to);
      if (!a || !b) continue;
      const d = (phone ? e.dm : e.dw) ?? autoPath(pos(a), pos(b));
      const base = el("path", { d, class: `edge${e.loop ? " edge--loop" : ""}` });
      const flow = el("path", { d, class: `edge-flow${e.loop ? " edge-flow--loop" : ""}`, "data-edge": e.id });
      edgesG.append(base, flow);
      edgeEls.set(e.id, flow);
    }
    svg.append(edgesG);

    const nodesG = el("g", { class: "flow-nodes" });
    nodeEls = new Map();
    for (const n of NODES) {
      const [cx, cy, w, h] = pos(n);
      const g = el("g", { class: `node node--${n.kind}`, transform: `translate(${cx} ${cy})` });
      g.append(
        el("rect", { class: "node-glow", x: -w / 2 - 4, y: -h / 2 - 4, width: w + 8, height: h + 8, rx: 9 }),
        el("rect", { class: "node-box", x: -w / 2, y: -h / 2, width: w, height: h, rx: 6 }),
      );
      const label = el("text", { class: "node-label", x: 0, y: n.kind === "helper" ? -3 : -4 });
      label.textContent = n.label;
      const sub = el("text", { class: "node-sub", x: 0, y: n.kind === "helper" ? 13 : 15 });
      sub.textContent = n.sub;
      g.append(label, sub);
      if (n.kind === "prod") {
        // padlock: closed until the approval stage, then the shackle lifts (CSS)
        const lock = el("g", { class: "node-lock", transform: `translate(${w / 2 - 16} ${-h / 2 + 8})` });
        lock.append(
          el("path", { class: "lock-shackle", d: "M 2.5 6 V 3.6 a 3.5 3.5 0 0 1 7 0 V 6" }),
          el("rect", { class: "lock-body", x: 0, y: 6, width: 12, height: 9, rx: 1.5 }),
        );
        g.append(lock);
      }
      nodesG.append(g);
      nodeEls.set(n.id, g);
    }
    svg.append(nodesG);

    packetLayer = el("g", { class: "flow-packets" });
    svg.append(packetLayer);

    canvas.replaceChildren(svg);
  };

  /* ---------- state ---------- */

  const setStatus = (i: number): void => {
    if (!status) return;
    const s = STAGES[i];
    status.textContent = s ? `stage ${String(i + 1).padStart(2, "0")}/${STAGES.length} · ${s.status}` : `stage 00/${STAGES.length} · idle`;
  };

  const clearTyping = (): void => {
    if (typeTimer) window.clearInterval(typeTimer);
    typeTimer = 0;
  };

  const pushLog = (text: string, typed: boolean): void => {
    const li = document.createElement("li");
    li.className = "flow-line";
    log.append(li);
    while (log.children.length > 7) log.firstElementChild?.remove();
    if (!typed) {
      li.textContent = text;
      return;
    }
    clearTyping();
    let i = 0;
    li.classList.add("is-typing");
    typeTimer = window.setInterval(() => {
      i += 2;
      li.textContent = text.slice(0, i);
      if (i >= text.length) {
        li.classList.remove("is-typing");
        clearTyping();
      }
    }, 22);
  };

  const resetVisual = (): void => {
    for (const g of nodeEls.values()) g.classList.remove("is-active", "is-done");
    for (const p of edgeEls.values()) p.classList.remove("is-hot", "is-done");
    packetLayer?.replaceChildren();
    packets = [];
    clearTyping();
    log.replaceChildren();
    root.classList.remove("is-approved");
  };

  const showAll = (): void => {
    resetVisual();
    for (const g of nodeEls.values()) g.classList.add("is-done");
    for (const p of edgeEls.values()) p.classList.add("is-done");
    for (const s of STAGES) pushLog(s.log, false);
    root.classList.add("is-approved");
    stageIdx = STAGES.length - 1;
    setStatus(stageIdx);
  };

  const enterStage = (i: number, now: number): void => {
    const s = STAGES[i];
    if (!s) return;
    stageIdx = i;
    stageStart = now;
    for (const g of nodeEls.values()) {
      if (g.classList.contains("is-active")) {
        g.classList.remove("is-active");
        g.classList.add("is-done");
      }
    }
    for (const p of edgeEls.values()) {
      if (p.classList.contains("is-hot")) {
        p.classList.remove("is-hot");
        p.classList.add("is-done");
      }
    }
    for (const id of s.lit) {
      const g = nodeEls.get(id);
      g?.classList.remove("is-done");
      g?.classList.add("is-active");
    }
    for (const id of s.edges) {
      const path = edgeEls.get(id);
      if (!path || !packetLayer) continue;
      path.classList.add("is-hot");
      const loop = path.classList.contains("edge-flow--loop");
      const dot = el("g", { class: `packet${loop ? " packet--fix" : ""}` });
      dot.append(
        el("circle", { r: phoneQuery.matches ? 9 : 11, fill: `url(#${loop ? "flow-dot-fix" : "flow-dot"})` }),
        el("circle", { r: 2.6, class: "packet-core" }),
      );
      packetLayer.append(dot);
      packets.push({ path, dot, len: path.getTotalLength(), t0: now, dur: Math.min(s.ms * 0.62, 1300) });
    }
    if (i === STAGES.length - 1) root.classList.add("is-approved");
    pushLog(s.log, true);
    setStatus(i);
  };

  /* ---------- loop ---------- */

  const ease = (t: number): number => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);

  // the story starts only once the visitor is past the PRESS START gate
  const entered = (): boolean => document.body.classList.contains("entered");
  const canRun = (): boolean => playing && onScreen && !document.hidden && entered();

  // performance.now() rather than the rAF timestamp: kick() re-bases timers
  // with performance.now(), so both must share one clock.
  const frame = (): void => {
    raf = 0;
    if (!canRun()) return;
    const now = performance.now();

    if (stageIdx < 0) enterStage(0, now);

    // move packets
    packets = packets.filter((p) => {
      const t = Math.min(1, (now - p.t0) / p.dur);
      const pt = p.path.getPointAtLength(ease(t) * p.len);
      p.dot.setAttribute("transform", `translate(${pt.x.toFixed(1)} ${pt.y.toFixed(1)})`);
      if (t >= 1) {
        p.dot.remove();
        return false;
      }
      return true;
    });

    const cur = STAGES[stageIdx];
    if (cur && now - stageStart >= cur.ms) {
      if (stageIdx < STAGES.length - 1) {
        enterStage(stageIdx + 1, now);
      } else if (!holdUntil) {
        holdUntil = now + 2400;
      } else if (now >= holdUntil) {
        holdUntil = 0;
        resetVisual();
        enterStage(0, now);
      }
    }
    raf = requestAnimationFrame(frame);
  };

  const kick = (): void => {
    if (!raf && canRun()) {
      // re-base timers so a resume doesn't skip stages
      const now = performance.now();
      const shift = now - stageStart;
      const cur = STAGES[stageIdx];
      if (cur && shift > cur.ms) stageStart = now - cur.ms * 0.5;
      for (const p of packets) p.t0 = now;
      raf = requestAnimationFrame(frame);
    }
  };

  const updateToggle = (): void => {
    if (!toggle) return;
    // the visible label states the action, so no aria-pressed (a toggle with a
    // changing label would announce contradictory state)
    toggle.textContent = playing ? "❚❚ pause" : "▶ play";
    root.classList.toggle("is-paused", !playing);
  };

  /* ---------- wire ---------- */

  build();
  if (reducedMotion) showAll();
  updateToggle();

  const onToggle = (): void => {
    playing = !playing;
    if (playing && reducedMotion && stageIdx === STAGES.length - 1 && root.classList.contains("is-approved")) {
      // first play from the static, fully-lit map: start the story from the top
      resetVisual();
      stageIdx = -1;
    }
    updateToggle();
    if (playing) kick();
    else if (raf) {
      cancelAnimationFrame(raf);
      raf = 0;
    }
  };
  toggle?.addEventListener("click", onToggle);

  // fresh document load: wait for the gate to hand over (body.entered)
  let bodyWatch: MutationObserver | null = null;
  if (!entered()) {
    bodyWatch = new MutationObserver(() => {
      if (!entered()) return;
      bodyWatch?.disconnect();
      bodyWatch = null;
      kick();
    });
    bodyWatch.observe(document.body, { attributes: true, attributeFilter: ["class"] });
  }

  const io = new IntersectionObserver(
    (entries) => {
      onScreen = entries.some((e) => e.isIntersecting);
      if (onScreen) kick();
    },
    { threshold: 0.15 },
  );
  io.observe(root);

  const onVis = (): void => {
    if (!document.hidden) kick();
  };
  document.addEventListener("visibilitychange", onVis);

  const onBreakpoint = (): void => {
    const wasDoneAll = root.classList.contains("is-approved") && !playing;
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    build();
    resetVisual();
    stageIdx = -1;
    if (wasDoneAll || (reducedMotion && !playing)) showAll();
    kick();
  };
  phoneQuery.addEventListener("change", onBreakpoint);

  return () => {
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    clearTyping();
    io.disconnect();
    bodyWatch?.disconnect();
    document.removeEventListener("visibilitychange", onVis);
    phoneQuery.removeEventListener("change", onBreakpoint);
    toggle?.removeEventListener("click", onToggle);
  };
}
