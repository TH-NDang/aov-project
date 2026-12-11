import { LocalTime } from "@aov/ui/components/local-time"
import { MetaFacts } from "@aov/ui/components/meta-facts"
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
 * The facts of a test server patch (ADR-052): the day it opened there and the day the market expects it, when one is
 * known, then the test server mark. A page head shows them as label pairs; a card, as icons with the label on hover.
 */
export function TestServerLead({
  release,
  look = "pairs",
  tag = true,
}: {
  release: PatchRelease
  look?: "pairs" | "icons"
  /** False when the test server mark stands elsewhere, such as above a page's title. */
  tag?: boolean
}) {
  const { locale, region, regions } = useWikiContext()
  const text = useWikiText()
  const zone = regions.find((market) => market.code === region)?.timeZone
  const expected = expectedRelease(release, region)
  const opened = text("Mở từ", "Open since")
  const coming = text("Dự kiến ra mắt", "Expected")
  return (
    <span className="wiki-patch-meta wiki-test-lead">
      <MetaFacts
        look={look}
        facts={[
          release.testOpenedOn && {
            key: "opened",
            label: opened,
            title: look === "icons" ? opened : undefined,
            icon: <WikiIcon name="unlock" size={14} />,
            value: <LocalTime value={release.testOpenedOn} format={DAY} locale={locale} />,
          },
          expected && {
            key: "expected",
            label: coming,
            title: look === "icons" ? coming : undefined,
            icon: <WikiIcon name="clock" size={14} />,
            value: <LocalTime value={expected} sourceTimeZone={zone} format={DAY} locale={locale} />,
          },
        ]}
      />
      {tag && <TestServerTag />}
    </span>
  )
}

/** The test server mark: a dashed pill with the flask. */
export function TestServerTag() {
  const text = useWikiText()
  return (
    <span className="wiki-test-tag">
      <WikiIcon name="flask" size={14} />
      {text("Máy chủ thử nghiệm", "Test server")}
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
