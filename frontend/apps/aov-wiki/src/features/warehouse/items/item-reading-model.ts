// vi-only: a pattern read against game text; the English one beside it reads the en-US descriptions.
const COOLDOWN_SENTENCE = /(?<=[.!?)]\s*)(?:Hồi chiêu|Cooldown)\s*:\s*\d+(?:[.,]\d+)?\s*(?:giây|seconds?|s)\.?\s*$/i

/**
 * An effect's text without the sentence that only gives its cooldown, for a page that says the cooldown beside the
 * effect's name. A cooldown told any other way, or in the middle of the text, stays.
 */
export function withoutCooldown(text: string) {
  const left = text.replace(COOLDOWN_SENTENCE, "").trimEnd()
  return left || text
}
