import type { Setting, SettingOption, SettingsPanel, SettingsTab, Words } from "./settings-types.ts"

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
 * One setting or panel as plain text to paste in a chat: its name and where it is in the game, its options, what it
 * does or what the game says of it, the tip, and the address of its place on the Wiki when one is given (a share sheet
 * takes the address apart from the text).
 */
export function exhibitText(
  entry: Setting | SettingsPanel,
  tab: SettingsTab,
  english: boolean,
  address?: string,
): string {
  const say = (words: Words) => (english ? words[1] : words[0])
  const lines = [
    say(entry.name),
    say([`Cài đặt Liên Quân, mục ${tab.name[0]}`, `Arena of Valor settings, ${tab.name[1]} tab`]),
  ]
  if (entry.kind === "panel") lines.push(...entry.lines.map(say))
  else {
    if ("options" in entry) lines.push(...entry.options.map((option) => `- ${optionLine(option, say)}`))
    if (entry.kind === "level") lines.push(`- ${say(entry.low)} – ${say(entry.high)}`)
    if (entry.explain) lines.push(say(entry.explain))
    else if (entry.hint) lines.push(...entry.hint.lines.map(say))
    if (entry.tip) lines.push(`${say(["Mẹo", "Tip"])}: ${say(entry.tip)}`)
  }
  if (address) lines.push(address)
  return lines.join("\n")
}
