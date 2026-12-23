import type { Setting, SettingPicture, SettingsPanel, SettingsTab, Words } from "./settings-types.ts"

/**
 * How a setting is shown on its tab's page, by what there is to show of it:
 * - `stage`, a large framed piece, when it has pictures to show;
 * - `idea`, a card, when there are words to show: what it does, the game's "?" card, a tip, or a line per option;
 * - `index`, a line of the list closing the page, when all there is to show is its name and options.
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

export interface TabExhibits {
  panels: SettingsPanel[]
  stages: Setting[]
  ideas: Setting[]
  /** The plain settings, under the game's headings where it has some. */
  index: { heading?: Words; settings: Setting[] }[]
  /** The settings that belong to another, by the key of the one they belong to; they are shown inside it. */
  inside: ReadonlyMap<string, Setting[]>
}

/**
 * The entries of one tab as the page shows them: its panels, then the settings with pictures, then those with words,
 * then the plain ones in the game's order. A setting that belongs to another goes inside that one, unless it has
 * pictures of its own to show: then it is a piece of its own, so its pictures are seen. A setting is shown once.
 */
export function arrangeTab(tab: SettingsTab, shown: (picture: SettingPicture) => boolean): TabExhibits {
  const exhibits: TabExhibits = { panels: [], stages: [], ideas: [], index: [], inside: new Map() }
  const inside = exhibits.inside as Map<string, Setting[]>
  let heading: Words | undefined
  for (const entry of tab.entries) {
    if (entry.kind === "panel") {
      exhibits.panels.push(entry)
      continue
    }
    if (entry.group) heading = entry.group
    const look = exhibitLook(entry, shown)
    if (entry.under && look !== "stage") {
      inside.set(entry.under, [...(inside.get(entry.under) ?? []), entry])
      continue
    }
    if (look === "stage") exhibits.stages.push(entry)
    else if (look === "idea") exhibits.ideas.push(entry)
    else {
      const last = exhibits.index[exhibits.index.length - 1]
      if (last && last.heading === heading) last.settings.push(entry)
      else exhibits.index.push({ heading, settings: [entry] })
    }
  }
  return exhibits
}
