import { skillExpansionToCommand } from "./slash-display";

const BRAND = "Pi Web";
// Browsers don't expose the native tab width. Measure the subject (not the brand
// suffix) against a typical tab's text area, so wide CJK titles scroll sooner.
const TAB_TEXT_PX = 150;
const MARQUEE_STEP_MS = 350;
const segmenter = typeof Intl.Segmenter === "function" ? new Intl.Segmenter(undefined, { granularity: "grapheme" }) : null;

function* characters(text: string): Generator<string> {
  if (!segmenter) { yield* text; return; } // Older browsers: at least keep surrogate pairs together.
  for (const { segment } of segmenter.segment(text)) yield segment;
}

function promptTitle(message: string): string {
  if (!message || message === "(no messages)") return "";
  const firstLine = (skillExpansionToCommand(message) ?? message).trimStart().split(/[\r\n]/, 1)[0];
  // A newly sent prompt can still be an entire pasted document, not a catalogue preview.
  let preview = "";
  let count = 0;
  for (const character of characters(firstLine)) {
    if (++count > 50) return `${preview.trimEnd()}…`;
    preview += character;
  }
  return preview;
}

/** Only names the user would recognize; the cwd is deliberately not a fallback. */
export function browserTabLabel(name?: string, firstMessage?: string, projectAlias?: string): string {
  const topic = (name?.trim() || promptTitle(firstMessage ?? "")).replace(/\s+/g, " ").trim();
  const project = projectAlias?.replace(/\s+/g, " ").trim() ?? "";
  return topic && project && topic !== project ? `${topic} · ${project}` : topic || project;
}

// A space travels with the previous grapheme: document.title trims leading
// whitespace, so a separate stop there would repeat the same visible frame.
function marqueeOffsets(track: string): number[] {
  const offsets: number[] = [];
  let at = 0;
  for (const glyph of characters(track)) {
    if (glyph !== " ") offsets.push(at);
    at += glyph.length;
  }
  return offsets;
}

/** Own document.title while the app shell is mounted. No React render per frame. */
export function mountBrowserTabTitle(label: string): () => void {
  const fullTitle = label ? `${label} - ${BRAND}` : BRAND;
  let frame = fullTitle;
  const paint = () => { if (document.title !== frame) document.title = frame; };
  paint();
  // Navigation metadata and extension UI requests can also write the title.
  // Reassert the current frame, not the start of the animation.
  const observer = new MutationObserver(paint);
  observer.observe(document.head, { childList: true, subtree: true, characterData: true });

  const context = label && document.createElement("canvas").getContext("2d");
  if (!context) return () => observer.disconnect();
  context.font = "13px system-ui";
  if (context.measureText(label).width <= TAB_TEXT_PX) return () => observer.disconnect();

  // Move a fixed-length window around the entire title, brand included.
  // The browser collapses a run of separator spaces to a single space.
  const track = `${fullTitle} `;
  const loop = track + track;
  const offsets = marqueeOffsets(track);
  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  let timer: number | undefined;
  let index = 0;
  const step = () => {
    index = (index + 1) % offsets.length;
    const offset = offsets[index];
    frame = loop.slice(offset, offset + track.length).trimEnd();
    paint();
  };
  const sync = () => {
    if (document.visibilityState === "visible" && document.hasFocus() && !motion.matches) {
      timer ??= window.setInterval(step, MARQUEE_STEP_MS);
    } else {
      window.clearInterval(timer);
      timer = undefined;
      index = 0;
      frame = fullTitle;
      paint();
    }
  };
  window.addEventListener("focus", sync);
  window.addEventListener("blur", sync);
  document.addEventListener("visibilitychange", sync);
  motion.addEventListener("change", sync);
  sync();
  return () => {
    window.clearInterval(timer);
    window.removeEventListener("focus", sync);
    window.removeEventListener("blur", sync);
    document.removeEventListener("visibilitychange", sync);
    motion.removeEventListener("change", sync);
    observer.disconnect();
    if (frame !== fullTitle && document.title === frame) document.title = fullTitle;
  };
}
