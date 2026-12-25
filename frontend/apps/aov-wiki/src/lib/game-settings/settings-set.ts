import { ALL_SETTINGS } from "./settings-catalog.ts"
import { SETTING_NUMBERS } from "./settings-numbers.ts"
import { SETTINGS_TOPICS, settingsInside, settingsSetPath, type SettingsTopic } from "./settings-topics.ts"
import { isSetting, type Setting, type Words } from "./settings-types.ts"

/**
 * A reader's settings set (ADR-075): what they picked for some settings, to send in one link or code, and the market
 * whose game they set it in. A value is the place of the option picked in its list, 0 (off) or 1 (on) for a switch,
 * and a step from 0 to `LEVEL_STEPS` for a slider without named steps.
 */
export interface SettingsSet {
  /** The market code the set was made in, such as "VN". */
  market: string
  /** The value picked for each setting, by the setting's key. */
  picks: ReadonlyMap<string, number>
}

/** The address parameter that carries a shared set. */
export const SET_PARAM = "set"

/** The internal path that opens a set from its code. */
export const setPath = (code: string) => `${settingsSetPath}?${SET_PARAM}=${code}`

export const LEVEL_STEPS = 10

export const SWITCH_WORDS: readonly [Words, Words] = [
  ["Tắt", "Off"],
  ["Bật", "On"],
]

/** How many values a setting can take. */
export const valueCount = (setting: Setting) =>
  setting.kind === "toggle" ? 2 : setting.kind === "level" ? LEVEL_STEPS + 1 : setting.options.length

const isValue = (setting: Setting, value: number) =>
  Number.isInteger(value) && value >= 0 && value < valueCount(setting)

const BY_KEY = new Map(ALL_SETTINGS.map((setting) => [setting.key, setting]))
const BY_NUMBER = new Map(ALL_SETTINGS.map((setting) => [SETTING_NUMBERS[setting.key], setting]))

/**
 * The markets whose game the page's list of settings was checked against, each with the settings its game has. A
 * market not named here was never checked: its sets read with the list as it is, and nothing is said of what its game
 * lacks, since missing data is not proof (as in ADR-072).
 */
const MARKET_SETTINGS: Readonly<Record<string, ReadonlySet<string>>> = {
  VN: new Set(BY_KEY.keys()),
}

/** Whether the game of a checked market is known not to have a setting. */
export const missingInMarket = (market: string, key: string) => MARKET_SETTINGS[market]?.has(key) === false

/**
 * A set as a short code: the market in small letters, the format's version, a dash, then three base-36 characters
 * per setting picked, two for its number (settings-numbers.ts) and one for its value, by number: `vn1-01a0b1`.
 * Version 1 holds numbers up to 1295 and values up to 35. A setting's options keep their places in the code, so a
 * game that puts a new option before others needs a new version that moves the old values.
 */
const VERSION = "1"
const CODE = /^([a-z]{2,4})1-((?:[0-9a-z]{3})*)$/

export function encodeSet(set: SettingsSet) {
  const picks = [...set.picks]
    .flatMap(([key, value]) => {
      const setting = BY_KEY.get(key)
      return setting && isValue(setting, value) ? [[SETTING_NUMBERS[key]!, value] as const] : []
    })
    .sort(([a], [b]) => a - b)
  return `${set.market.toLowerCase()}${VERSION}-${picks.map(([n, value]) => n.toString(36).padStart(2, "0") + value.toString(36)).join("")}`
}

/** A code read back: the code as written, its set, and how many picks name what this Wiki does not know. */
export interface ReadSet {
  code: string
  set: SettingsSet
  unknown: number
}

/** The set a code holds, leaving out what this Wiki does not know; null when the text is not a code. */
export function decodeSet(code: string): ReadSet | null {
  const text = code.trim().toLowerCase()
  const match = CODE.exec(text)
  if (!match) return null
  const [, market, body] = match
  const picks = new Map<string, number>()
  let unknown = 0
  for (let index = 0; index < body!.length; index += 3) {
    const setting = BY_NUMBER.get(parseInt(body!.slice(index, index + 2), 36))
    const value = parseInt(body!.slice(index + 2, index + 3), 36)
    if (setting && isValue(setting, value)) picks.set(setting.key, value)
    else unknown += 1
  }
  return { code: text, set: { market: market!.toUpperCase(), picks }, unknown }
}

/**
 * The set in anything a reader may paste: a link with `?set=`, the text the page copies (which ends with that link)
 * or the bare code. Null when none is found. A market's own game code, if its game ever has one, is read here too.
 */
export function readPastedSet(pasted: string): ReadSet | null {
  const text = pasted.trim()
  const inLink = new RegExp(`[?&]${SET_PARAM}=([0-9a-zA-Z-]+)`).exec(text)
  if (inLink) return decodeSet(inLink[1]!)
  return /\s/.test(text) ? null : decodeSet(text)
}

/** A set with one setting picked, or let go when `value` is null. */
export function withPick(set: SettingsSet, key: string, value: number | null): SettingsSet {
  const picks = new Map(set.picks)
  if (value === null) picks.delete(key)
  else picks.set(key, value)
  return { ...set, picks }
}

/** The words of a value: its option's label, Off or On, or the step of a slider out of ten. */
export function valueWords(setting: Setting, value: number): Words {
  if (setting.kind === "toggle") return SWITCH_WORDS[value] ?? ["?", "?"]
  if (setting.kind === "level") return [`Mức ${value}/${LEVEL_STEPS}`, `Level ${value}/${LEVEL_STEPS}`]
  return setting.options[value]?.label ?? ["?", "?"]
}

/** A run of settings under one heading of a topic, in the page's order. */
export interface SetSection {
  topic: SettingsTopic
  name?: Words
  settings: readonly Setting[]
}

/**
 * Every setting of the page, section by section as the topics show them, each listed one followed by the settings
 * the page draws inside it. With a set, only the settings it picks, and only the sections that keep one.
 */
export function setSections(set?: SettingsSet): SetSection[] {
  return SETTINGS_TOPICS.flatMap((topic) =>
    topic.sections.flatMap((section) => {
      const settings = section.entries
        .filter(isSetting)
        .flatMap((setting) => [setting, ...settingsInside(setting.key)])
        .filter((setting) => !set || set.picks.has(setting.key))
      return settings.length ? [{ topic, name: section.name, settings }] : []
    }),
  )
}

/**
 * The set as plain text to paste in a chat: its title, the settings topic by topic, then the link that opens it.
 * `say` picks the reader's language from a pair of words.
 */
export function setText(set: SettingsSet, say: (words: Words) => string, title: string, link: string) {
  const topics = new Map<SettingsTopic, string[]>()
  for (const section of setSections(set)) {
    const lines = topics.get(section.topic) ?? []
    for (const setting of section.settings)
      lines.push(`- ${say(setting.name)}: ${say(valueWords(setting, set.picks.get(setting.key)!))}`)
    topics.set(section.topic, lines)
  }
  const groups = [...topics].map(([topic, lines]) => [say(topic.name), ...lines].join("\n"))
  return [title, ...groups, `${say(["Xem bộ này", "Open this set"])}: ${link}`].join("\n\n")
}
