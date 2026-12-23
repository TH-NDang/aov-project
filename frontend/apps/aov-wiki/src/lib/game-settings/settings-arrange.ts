import type { Setting, SettingPicture, SettingsEntry, SettingsPanel } from "./settings-types.ts"

/**
 * How a setting is shown in its topic, by what there is to show of it:
 * - `stage`, a row with its pictures, when it has pictures to show;
 * - `idea`, a row of words: what it does, the game's "?" card, a tip, or a line per option;
 * - `index`, a short line with its name and options, when that is all there is.
 */
export type ExhibitLook = "stage" | "idea" | "index"

/** The pictures of a setting and of its options. */
export const picturesOf = (setting: Setting): SettingPicture[] => [
  ...(setting.pictures ?? []),
  ...("options" in setting ? setting.options.flatMap((option) => (option.picture ? [option.picture] : [])) : []),
]

export function exhibitLook(setting: Setting, shown: (picture: SettingPicture) => boolean): ExhibitLook {
  if (picturesOf(setting).some(shown)) return "stage"
  const optionWords = "options" in setting && setting.options.some((option) => option.hint)
  if (setting.explain || setting.hint?.lines.length || setting.tip || optionWords) return "idea"
  return "index"
}

/** A part of a section: a setting or panel with room of its own, or a run of short lines that stand together. */
export type SectionPart =
  { kind: "row"; setting: Setting } | { kind: "panel"; panel: SettingsPanel } | { kind: "lines"; settings: Setting[] }

/**
 * A section's entries in its order, with each run of plain settings (nothing to show but name and options) gathered
 * into one block of short lines, so a handful of switches reads as one list rather than as many rows. A plain setting
 * holding one with words of its own gets a row, so those words are seen.
 */
export function arrangeSection(
  entries: readonly SettingsEntry[],
  shown: (picture: SettingPicture) => boolean,
  insideOf: (key: string) => readonly Setting[],
): SectionPart[] {
  const parts: SectionPart[] = []
  for (const entry of entries) {
    if (entry.kind === "panel") {
      parts.push({ kind: "panel", panel: entry })
      continue
    }
    const plain = [entry, ...insideOf(entry.key)].every((setting) => exhibitLook(setting, shown) === "index")
    if (!plain) {
      parts.push({ kind: "row", setting: entry })
      continue
    }
    const last = parts[parts.length - 1]
    if (last?.kind === "lines") last.settings.push(entry)
    else parts.push({ kind: "lines", settings: [entry] })
  }
  return parts
}
