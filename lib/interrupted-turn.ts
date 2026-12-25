import type { AgentMessage } from "@earendil-works/pi-agent-core";

// Keep the transcript intact, including failed attempts. Providers skip
// failed/aborted replies, so retries across them need only one instruction.
export function dedupeResumeMessages(messages: AgentMessage[]): AgentMessage[] {
  let previous: string | undefined;
  return messages.filter((message) => {
    if (message.role === "custom" && message.customType === "pi-web:resume"
      && typeof message.content === "string") {
      if (message.content === previous) return false;
      previous = message.content;
    } else if (message.role !== "assistant"
      || (message.stopReason !== "error" && message.stopReason !== "aborted")) {
      previous = undefined;
    }
    return true;
  });
}

// Narrower than pi's general retry policy: never auto-continue a user abort,
// a length limit, or a provider refusal just because the button is available.
export function isConnectionFailure(error: string): boolean {
  if (/\b(?:401|403|429|quota|billing|unauthorized|forbidden)\b/i.test(error)) return false;
  return /\b(?:ECONNRESET|ECONNREFUSED|ECONNABORTED|ETIMEDOUT|EPIPE|EAI_AGAIN|ENOTFOUND|UND_ERR_SOCKET)\b/i.test(error)
    || /fetch failed|network error|connection (?:error|lost|closed|reset|refused|timed out)|socket hang up|other side closed|websocket (?:closed|error)|request timed out/i.test(error)
    || /stream (?:disconnected|closed before|ended (?:before|without)|was interrupted)|upstream_stream_read_error|^terminated$/i.test(error);
}

// An idle session can also end mid-turn if the process exited before
// persisting the next assistant message. Only the active tail qualifies.
export function isInterruptedTail(message?: { role: string; stopReason?: string }): boolean {
  if (!message) return false;
  if (message.role === "user" || message.role === "toolResult") return true;
  return message.role === "assistant"
    && ["aborted", "error", "length", "toolUse"].includes(message.stopReason ?? "");
}
