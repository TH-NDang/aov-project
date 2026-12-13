/** Words in the Wiki's two languages: Vietnamese as the VN game writes it, then English. */
export type Words = readonly [vi: string, en: string]

/** The game's Settings menu, one tab per entry, in the game's order. */
export type SettingsTabKey =
  "graphics" | "controls" | "interface" | "display" | "privacy" | "sound" | "quickChat" | "network" | "networkCheck"

/**
 * A picture of a setting or of one of its options. `art` names it in `SETTING_ART`, which holds the Media address once
 * the picture is uploaded; until then the page leaves it out (and marks the empty place while developing).
 */
export interface SettingPicture {
  art: string
  alt: Words
  /** The game's own words under the picture, when it has some. */
  caption?: Words
  /** "wide" for a screenshot of the battlefield, "tall" for a crop of the buttons. */
  shape?: "wide" | "tall"
}

/** The card the game opens from the "?" beside a setting: its title and lines, as the game writes them. */
export interface GameHint {
  title?: Words
  lines: readonly Words[]
}

export interface SettingOption {
  label: Words
  /** The smaller second line the game writes under the label. */
  note?: Words
  /** The game marks this option as its default. */
  isDefault?: boolean
  /** The game marks this option as the one it suggests for the reader's device. */
  suggested?: boolean
  /** What the game's own card says about this option. */
  hint?: Words
  picture?: SettingPicture
}

interface SettingBase {
  /**
   * The setting's number in a shared setup code. Never change or reuse one; a new setting takes the next free number.
   */
  n: number
  /** The setting's anchor on the page, in English. */
  key: string
  name: Words
  /** The key of the setting this one belongs to, which the game draws with a small diamond under it. */
  under?: string
  /** A heading the game writes over this setting and the ones after it, within the tab. */
  group?: Words
  /** The card behind the game's "?", where it has been read. */
  hint?: GameHint
  /** The game has a "?" beside the setting whose card has not been read yet. */
  hintUnread?: boolean
  /** What the setting does, in the Wiki's own words; written only where it is known for sure. */
  explain?: Words
  /** A short piece of advice on choosing. */
  tip?: Words
  pictures?: readonly SettingPicture[]
}

/** Pick one of several named options, as the game's row of option boxes. */
export interface ChoiceSetting extends SettingBase {
  kind: "choice"
  options: readonly SettingOption[]
}

/** Pick one step on a slider whose steps the game names, from the lowest to the highest. */
export interface ScaleSetting extends SettingBase {
  kind: "scale"
  options: readonly SettingOption[]
}

/** A slider without named steps; the Wiki counts it in ten steps between its two ends. */
export interface LevelSetting extends SettingBase {
  kind: "level"
  low: Words
  high: Words
}

/** On or off. */
export interface ToggleSetting extends SettingBase {
  kind: "toggle"
}

export type Setting = ChoiceSetting | ScaleSetting | LevelSetting | ToggleSetting

/** A part of a tab that is not a setting to pick, such as the button editor; it has no place in a setup code. */
export interface SettingsPanel {
  kind: "panel"
  key: string
  name: Words
  group?: Words
  lines: readonly Words[]
  hint?: GameHint
  pictures?: readonly SettingPicture[]
  /** A panel the page draws in its own way. */
  view?: "quickChat" | "networkCheck"
}

export type SettingsEntry = Setting | SettingsPanel

export interface SettingsTab {
  key: SettingsTabKey
  /** The name in the game's menu. */
  name: Words
  /** What the tab is for, in one short line. */
  blurb: Words
  entries: readonly SettingsEntry[]
}

/** The steps of a level slider: 0 at its low end to 10 at its high end. */
export const LEVEL_STEPS = 10

export const isSetting = (entry: SettingsEntry): entry is Setting => entry.kind !== "panel"

/** How many values a setting takes: its options, two for a toggle, eleven steps for a level. */
export function valueCount(setting: Setting) {
  if (setting.kind === "toggle") return 2
  if (setting.kind === "level") return LEVEL_STEPS + 1
  return setting.options.length
}
