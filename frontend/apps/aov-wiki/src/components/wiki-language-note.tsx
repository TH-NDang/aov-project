import { X } from "lucide-react"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { WIKI_LOCALES } from "@aov/ui/lib/wiki-routes"
import { useWikiAddress } from "../context/wiki-address"
import { useWikiText } from "../context/wiki-context"
import { readBrowsingPreferences } from "../lib/browsing-preferences"
import { deviceOwnLocale, readerDevice } from "../lib/reader-home"
import { WikiIcon } from "./wiki-icon"
import "./wiki-language-note.css"

const nameOf = (locale: string) => WIKI_LOCALES.find((row) => row.locale === locale)?.name

/**
 * Says that a link opened in the reader's language instead of the one it was sent in, with the way back to that one and
 * to the language their device is set to (ADR-105); a press on either is remembered. It takes the place of the beta strip
 * over the header, and goes as the reader moves on. On a phone an armory entry rises right under it, so it stays lit
 * there and a press on it leaves the entry open; its line then only has room for the names of the languages.
 */
export function WikiLanguageNote() {
  const { locale, sentIn, switchLocale, dismissSentIn } = useWikiAddress()
  const text = useWikiText()
  const compact = usePageLayout() === "compact"
  if (!sentIn) return null
  // Who chose a language once is not offered the device's again.
  const own = readBrowsingPreferences().picked ? undefined : deviceOwnLocale(readerDevice())
  const others = new Set([sentIn, own].flatMap((other) => (other && other !== locale ? [other] : [])))
  return (
    <aside className="beta-bar wiki-language-note" data-over-sheets aria-label={text("Ngôn ngữ", "Language")}>
      <p className="beta-bar-line">
        <WikiIcon className="wiki-language-note-mark" name="globe" size={16} />
        <span className="beta-bar-day" role="status">
          {compact ? nameOf(locale) : text("Đã chuyển sang tiếng Việt", `Switched to ${nameOf(locale)}`)}
        </span>
        {[...others].map((other) => (
          <button
            key={other}
            type="button"
            lang={other}
            className="wiki-language-note-choice"
            onClick={() => switchLocale(other)}
          >
            {nameOf(other)}
          </button>
        ))}
      </p>
      <button
        type="button"
        className="beta-bar-close"
        aria-label={text("Đóng thông báo", "Close notice")}
        onClick={dismissSentIn}
      >
        <X size={16} aria-hidden="true" />
      </button>
    </aside>
  )
}
