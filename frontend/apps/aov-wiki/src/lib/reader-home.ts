import { guessedRegion, WINDOWS_SHARED_ZONE } from "@aov/ui/lib/reader-region"
import { browserTimeZone } from "@aov/ui/lib/time-zone"
import { WIKI_LOCALES, type WikiLocale } from "@aov/ui/lib/wiki-routes"

/** What a browser says of the reader without being asked; nothing of it leaves the device. */
export interface ReaderDevice {
  languages: readonly string[]
  timeZone: string
  windows: boolean
}

export const readerDevice = (): ReaderDevice => ({
  languages: navigator.languages?.length ? navigator.languages : [navigator.language].filter(Boolean),
  timeZone: browserTimeZone(),
  windows: /windows/i.test(navigator.userAgent),
})

/** The game market a region plays in: Hong Kong and Macao play on Taiwan's. */
const MARKET_OF: Record<string, string> = { VN: "VN", TH: "TH", TW: "TW", HK: "TW", MO: "TW", ID: "ID" }
const MARKET_LOCALE: Record<string, WikiLocale> = { VN: "vi-VN", TH: "th-TH", TW: "zh-TW", ID: "id-ID" }

const regionOf = ({ languages, timeZone, windows }: ReaderDevice) => guessedRegion(languages, timeZone, { windows })

/** The market the reader most likely plays in, or null. */
export const deviceMarket = (device: ReaderDevice): string | null => MARKET_OF[regionOf(device) ?? ""] ?? null

/** The Wiki language of a browser's language tag, if the Wiki has it; any Chinese reads the Chinese pages. */
function localeOfTag(tag: string) {
  const language = tag.split("-")[0]?.toLowerCase()
  return WIKI_LOCALES.find((row) => row.locale.split("-")[0] === language)?.locale
}

/**
 * The language a reader most likely wants: the one of their market, else the first of the browser's the Wiki has, else
 * English. Undefined where nothing tells, such as an English Windows on the clock Vietnam and Thailand share.
 */
export function deviceLocale(device: ReaderDevice): WikiLocale | undefined {
  const market = deviceMarket(device)
  if (market) return MARKET_LOCALE[market]
  if (!device.languages.length) return undefined
  if (device.windows && device.timeZone === WINDOWS_SHARED_ZONE) return undefined
  return device.languages.map(localeOfTag).find(Boolean) ?? "en-US"
}

/** The language the device itself is set to, when the Wiki has it. */
export const deviceOwnLocale = ({ languages }: ReaderDevice) => localeOfTag(languages[0] ?? "")
