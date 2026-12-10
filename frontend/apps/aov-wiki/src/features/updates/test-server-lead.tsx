import { LocalTime } from "@aov/ui/components/local-time"
import { WikiIcon } from "../../components/wiki-icon"
import { useWikiContext, useWikiText } from "../../context/wiki-context"
import { releaseDateValue, type PatchRelease } from "../../lib/updates-api"
import "./test-server-lead.css"

const DAY: Intl.DateTimeFormatOptions = { day: "2-digit", month: "2-digit", year: "numeric" }

/** When the reader's market expects a patch: its moment, else its day, else nothing yet. */
export function expectedRelease(release: PatchRelease, region: string) {
  const market = release.markets?.find((row) => row.region === region)
  return releaseDateValue(market?.effectiveOn, market?.effectiveAt ?? release.effectiveAt)
}

/**
 * The line under a test server patch's title: the test server mark, the day it opened there and the day the market
 * expects it, when one is known (ADR-052).
 */
export function TestServerLead({ release }: { release: PatchRelease }) {
  const { locale, region, regions } = useWikiContext()
  const text = useWikiText()
  const zone = regions.find((market) => market.code === region)?.timeZone
  const expected = expectedRelease(release, region)
  return (
    <span className="wiki-patch-meta wiki-test-lead">
      <span className="wiki-test-tag">
        <WikiIcon name="flask" size={14} />
        {text("Máy chủ thử nghiệm", "Test server")}
      </span>
      {release.testOpenedOn && (
        <span>
          {text("Mở từ", "Open since")} <LocalTime value={release.testOpenedOn} format={DAY} locale={locale} />
        </span>
      )}
      {expected && (
        <span>
          {text("Dự kiến ra mắt", "Expected")}{" "}
          <LocalTime value={expected} sourceTimeZone={zone} format={DAY} locale={locale} />
        </span>
      )}
    </span>
  )
}

/** One short line that the notes may still change before the patch comes out. */
export function TestServerNote() {
  const text = useWikiText()
  return (
    <p className="wiki-test-note">
      <WikiIcon name="flask" size={16} />
      {text("Có thể thay đổi trước khi ra mắt.", "May change before release.")}
    </p>
  )
}
