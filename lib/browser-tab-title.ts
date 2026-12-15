import { skillExpansionToCommand } from "./slash-display";

const BRAND = "Pi Web";
const TAB_LENGTH = 24;
const segmenter = typeof Intl.Segmenter === "function" ? new Intl.Segmenter(undefined, { granularity: "grapheme" }) : null;

function* characters(text: string): Generator<string> {
  if (!segmenter) { yield* text; return; } // Older browsers: at least keep surrogate pairs together.
  for (const { segment } of segmenter.segment(text)) yield segment;
}

// Stop after one extra grapheme, even if the first message is a pasted document.
function clip(text: string, limit: number): string {
  const parts: string[] = [];
  for (const character of characters(text)) {
    if (parts.length === limit) return parts.slice(0, -1).join("").trimEnd() + "…";
    parts.push(character);
  }
  return text;
}

export function browserTabLabel(name?: string, firstMessage?: string, projectName?: string): string {
  const prompt = firstMessage === "(no messages)" ? "" : firstMessage ?? "";
  const topic = (name?.trim() || (skillExpansionToCommand(prompt) ?? prompt).trimStart().split(/[\r\n]/, 1)[0])
    .replace(/\s+/g, " ").trim();
  const project = projectName?.replace(/\s+/g, " ").trim() ?? "";
  if (!project || !topic || topic === project) return clip(project || topic, TAB_LENGTH);

  // Leave room for the separator, a topic character and an ellipsis.
  const prefix = clip(project, TAB_LENGTH - 3) + "·";
  return prefix + clip(topic, TAB_LENGTH - Array.from(characters(prefix)).length);
}

export function mountBrowserTabTitle(label: string): () => void {
  const title = label || BRAND;
  const paint = () => { if (document.title !== title) document.title = title; };
  paint();
  // Navigation metadata and extension UI requests can also write the title.
  const observer = new MutationObserver(paint);
  observer.observe(document.head, { childList: true, subtree: true, characterData: true });
  return () => observer.disconnect();
}
