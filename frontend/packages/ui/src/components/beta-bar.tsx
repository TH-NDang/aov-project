import { useSyncExternalStore } from "react"
import { X } from "lucide-react"
import { useLocale } from "@aov/ui/hooks/use-locale-text"
import { betaBar, LAUNCH_DAY } from "@aov/ui/lib/launch"
import { localeText } from "@aov/ui/lib/locale-text"
import { formatCalendarDate } from "@aov/ui/lib/time-zone"
import { LabelMark, type LabelMarkFace } from "./label-mark"
import "./beta-bar.css"

const BETA: LabelMarkFace = { word: "BETA", glyph: "flask", tone: "silver", plain: true }

/**
 * The strip over the header of both public apps that says the site is a beta and which day it plans to open. It
 * belongs to the page and not to the window: it scrolls away and leaves the header at the top. A reader closes it once
 * for both apps, and it goes by itself on the day (launch.ts).
 */
export function BetaBar() {
  const shows = useSyncExternalStore(betaBar.subscribe, betaBar.shows, betaBar.shows)
  const locale = useLocale()
  if (!shows) return null
  const text = localeText(locale)
  // The month in words: 12/1 reads as the first of December in some of the languages.
  const day = formatCalendarDate(LAUNCH_DAY, { day: "numeric", month: "long", year: "numeric" }, locale)
  return (
    <aside className="beta-bar" aria-label={text("Bản beta", "Beta version")}>
      <p className="beta-bar-line">
        <LabelMark face={BETA} />
        <span className="beta-bar-day">{text(`Dự kiến ra mắt ${day}`, `Planned launch ${day}`)}</span>
      </p>
      <button
        type="button"
        className="beta-bar-close"
        aria-label={text("Đóng thông báo", "Close notice")}
        onClick={betaBar.close}
      >
        <X size={16} aria-hidden="true" />
      </button>
    </aside>
  )
}
