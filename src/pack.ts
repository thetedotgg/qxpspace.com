/**
 * pack.ts — "copy" buttons for the skills pack on /explore.
 *
 * Each button fetches its same-origin Markdown file and puts the text on the
 * clipboard. If the Clipboard API is unavailable (insecure context, denied),
 * it says so and the visitor can use the "view" link next to it instead.
 */

export function mountPackCopy(section: HTMLElement | null): () => void {
  if (!section) return () => {};
  const status = section.querySelector<HTMLElement>("#pack-status");
  let resetTimer = 0;

  const say = (msg: string): void => {
    if (status) status.textContent = msg;
  };

  const onClick = async (e: Event): Promise<void> => {
    const btn = (e.target as HTMLElement).closest<HTMLButtonElement>("button[data-copy-src]");
    const src = btn?.dataset.copySrc;
    if (!btn || !src) return;
    const name = src.split("/").slice(-2).join("/");
    try {
      if (!navigator.clipboard?.writeText) throw new Error("no clipboard");
      const res = await fetch(src, { credentials: "same-origin" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      await navigator.clipboard.writeText(await res.text());
      btn.textContent = "copied ✓";
      btn.classList.add("is-done");
      say(`${name} copied to the clipboard.`);
    } catch {
      btn.textContent = "use view ↗";
      say(`Couldn’t copy ${name} here — open it with “view” instead.`);
    }
    window.clearTimeout(resetTimer);
    resetTimer = window.setTimeout(() => {
      btn.textContent = "copy";
      btn.classList.remove("is-done");
    }, 2200);
  };

  const handler = (e: Event): void => void onClick(e);
  section.addEventListener("click", handler);
  return () => {
    section.removeEventListener("click", handler);
    window.clearTimeout(resetTimer);
  };
}
