import { dayMonth, formatCalendarDate } from "@aov/ui/lib/time-zone"
import { WikiIcon } from "../../components/wiki-icon"
import { useWikiContext, useWikiText } from "../../context/wiki-context"
import { linkStanding, type ListedLink, type OfficialLinksStatus } from "../../lib/official-links"
import "./checked-day.css"

/** The day a link was last seen to open; for a group, the earliest of its links that still do. */
export function CheckedDay({
  links,
  status,
  brief = false,
}: {
  links: readonly ListedLink[]
  status?: OfficialLinksStatus
  /** Leaves out the year, for a small button. */
  brief?: boolean
}) {
  const { locale } = useWikiContext()
  const text = useWikiText()
  const [oldest] = links
    .map((link) => linkStanding(link, status))
    .filter((standing) => !standing.broken)
    .map((standing) => standing.day)
    .sort()
  if (!oldest) return null
  return (
    <span className="wiki-link-day">
      <WikiIcon name="check" size={14} />
      <span className="sr-only">{text("Kiểm tra ngày", "Checked on")}</span>
      {brief ? dayMonth(oldest, locale) : formatCalendarDate(oldest, undefined, locale)}
    </span>
  )
}

/** Says in a link's place that its page stopped opening, and since when; a small button has room for the first only. */
export function BrokenNote({ day, brief }: { day: string; brief: boolean }) {
  const { locale } = useWikiContext()
  const text = useWikiText()
  const since = formatCalendarDate(day, undefined, locale)
  return (
    <span className="wiki-link-broken">
      <WikiIcon name="info" size={14} />
      {brief ? text("Đang lỗi", "Down") : text(`Không mở được từ ${since}`, `Not opening since ${since}`)}
    </span>
  )
}
