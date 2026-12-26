import { wordsIn } from "@aov/ui/lib/locale-text"
import type { Setting, SettingOption, SettingsPanel, Words } from "./settings-types.ts"

/** The marks the game puts on an option, in words. */
function optionMarks(option: SettingOption, say: (words: Words) => string) {
  return [
    option.note && say(option.note),
    option.isDefault && say(["mặc định", "default"]),
    option.suggested && say(["game gợi ý", "suggested"]),
  ].filter(Boolean)
}

/** One option as a line of plain text: its name, the game's marks in brackets, then what the game says of it. */
export function optionLine(option: SettingOption, say: (words: Words) => string) {
  const marks = optionMarks(option, say)
  const name = marks.length ? `${say(option.label)} (${marks.join(", ")})` : say(option.label)
  return option.hint ? `${name}: ${say(option.hint)}` : name
}

/**
 * One setting or panel in a line, for the preview of its shared link: what it does in the Wiki's words, else the
 * game's first line about it, else its options.
 */
export function exhibitSummary(entry: Setting | SettingsPanel, locale: string): string {
  const say = (words: Words) => wordsIn(locale, words)
  if (entry.kind === "panel") return entry.lines.map(say).join(" ")
  if (entry.explain) return say(entry.explain)
  const gameLine = entry.hint?.lines[0]
  if (gameLine) return say(gameLine)
  if (entry.kind === "level") return `${say(entry.low)} – ${say(entry.high)}`
  if (entry.kind === "toggle") return say(["Bật hoặc tắt.", "On or off."])
  return entry.options.map((option) => optionLine(option, say)).join("; ")
}
