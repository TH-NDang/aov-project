import { SETTINGS_BY_NUMBER, SETTINGS_TABS, TOGGLE_OPTIONS } from "./settings-catalog.ts"
import { isSetting, LEVEL_STEPS, valueCount, type Setting, type SettingsTabKey, type Words } from "./settings-types.ts"

/**
 * A reader's settings: the value picked for each setting, by its number. A value is the place of the option picked in
 * its list, 0 (off) or 1 (on) for a toggle, and a step from 0 to 10 for a level.
 */
export type Setup = ReadonlyMap<number, number>

export const EMPTY_SETUP: Setup = new Map()

/** The address parameter that carries a shared setup. */
export const SETUP_PARAM = "setup"

/**
 * A setup as a short code for links: the format's version, then three base-36 characters per setting picked, two for
 * its number and one for its value, by number. Version 1 holds numbers up to 1295 and values up to 35.
 */
const VERSION = "1"
const CODE = /^1(?:[0-9a-z]{3})*$/

const isValue = (setting: Setting, value: number) =>
  Number.isInteger(value) && value >= 0 && value < valueCount(setting)

export function encodeSetup(setup: Setup) {
  const picks = [...setup]
    .filter(([n, value]) => {
      const setting = SETTINGS_BY_NUMBER.get(n)
      return setting !== undefined && isValue(setting, value)
    })
    .sort(([a], [b]) => a - b)
  return VERSION + picks.map(([n, value]) => n.toString(36).padStart(2, "0") + value.toString(36)).join("")
}

/** The setup a code holds, leaving out settings this Wiki does not know; null when the text is not a code. */
export function decodeSetup(code: string): Map<number, number> | null {
  const text = code.trim().toLowerCase()
  if (!CODE.test(text)) return null
  const setup = new Map<number, number>()
  for (let index = 1; index < text.length; index += 3) {
    const n = parseInt(text.slice(index, index + 2), 36)
    const value = parseInt(text.slice(index + 2, index + 3), 36)
    const setting = SETTINGS_BY_NUMBER.get(n)
    if (setting && isValue(setting, value)) setup.set(n, value)
  }
  return setup
}

/**
 * The setup in anything a reader may paste: a link with `?setup=`, the text the page copies (which ends with that
 * link) or the bare code. Null when none is found.
 */
export function readPastedSetup(pasted: string) {
  const text = pasted.trim()
  const inLink = text.match(new RegExp(`[?&]${SETUP_PARAM}=([0-9a-zA-Z]+)`))
  if (inLink) return decodeSetup(inLink[1]!)
  return /\s/.test(text) ? null : decodeSetup(text)
}

export const sameSetup = (a: Setup, b: Setup) => encodeSetup(a) === encodeSetup(b)

/** A setup with one setting picked, or cleared when `value` is null. */
export function withPick(setup: Setup, n: number, value: number | null) {
  const next = new Map(setup)
  if (value === null) next.delete(n)
  else next.set(n, value)
  return next
}

/** The words of a value: its option's label, Off/On, or the step of a level out of ten. */
export function valueWords(setting: Setting, value: number): Words {
  if (setting.kind === "toggle") return TOGGLE_OPTIONS[value]?.label ?? ["?", "?"]
  if (setting.kind === "level") return [`${value}/${LEVEL_STEPS}`, `${value}/${LEVEL_STEPS}`]
  return setting.options[value]?.label ?? ["?", "?"]
}

/** How many settings of a tab the setup picks, and how many it has. */
export function tabCounts(setup: Setup, tab: SettingsTabKey) {
  const settings = SETTINGS_TABS.find((row) => row.key === tab)?.entries.filter(isSetting) ?? []
  return { picked: settings.filter((setting) => setup.has(setting.n)).length, total: settings.length }
}

/** The settings a setup picks, tab by tab in the game's order, each with its value. */
export function setupRows(setup: Setup) {
  return SETTINGS_TABS.flatMap((tab) => {
    const rows = tab.entries.filter(isSetting).flatMap((setting) => {
      const value = setup.get(setting.n)
      return value === undefined ? [] : [{ setting, value }]
    })
    return rows.length ? [{ tab, rows }] : []
  })
}

/**
 * The setup as plain text to paste in a chat: a title, the settings tab by tab, and the link that opens it. `pick`
 * chooses the reader's language from a pair of words.
 */
export function setupText(setup: Setup, pick: (words: Words) => string, link: string) {
  const groups = setupRows(setup).map(({ tab, rows }) =>
    [
      pick(tab.name),
      ...rows.map(({ setting, value }) => `- ${pick(setting.name)}: ${pick(valueWords(setting, value))}`),
    ].join("\n"),
  )
  return [
    pick(["Bộ cài đặt Liên Quân", "Arena of Valor settings"]),
    ...groups,
    `${pick(["Xem và dùng bộ này", "See and use this setup"])}: ${link}`,
  ].join("\n\n")
}

/** An internal path that carries a setup code, before its hash. */
export function withSetupParam(path: string, code: string) {
  const [route, hash] = path.split("#")
  const joiner = route!.includes("?") ? "&" : "?"
  return `${route}${joiner}${SETUP_PARAM}=${code}${hash === undefined ? "" : `#${hash}`}`
}
