import { useUserTimeZone } from "@aov/ui/lib/time-zone"
import { RegionMark } from "../../../components/region-mark"
import { useStreamLocale } from "../../../components/stream-locale"
import { competitionRegionName } from "../../../lib/competition-filters"
import { useNow } from "../../../lib/use-now"
import { regionClocks } from "../model/region-clocks"
import "./region-clocks.css"

/**
 * What time it is now in the game's main regions: a tile each at the top of the column beside the feed. `strip` is the
 * one line over the feed where the screen has no such column; the flags alone name the regions there.
 */
export function RegionClocks({ strip }: { strip?: boolean }) {
  const { text, languageTag } = useStreamLocale()
  const now = useNow()
  const timeZone = useUserTimeZone()
  return (
    <ul
      className="rc"
      data-strip={strip || undefined}
      aria-label={text("Giờ hiện tại ở các khu vực", "Time now by region")}
    >
      {regionClocks(now, timeZone, languageTag).map(({ code, clock, half, apart }) => (
        <li key={code}>
          <span className="rc-flag">
            <RegionMark code={code} size={strip ? 18 : 20} />
          </span>
          <span className={strip ? "sr-only" : "rc-name"}>{competitionRegionName(code, languageTag)}</span>
          <time className="rc-clock" dateTime={new Date(now).toISOString()}>
            {clock}
            {half && <small>{half}</small>}
          </time>
          {apart && (
            <span className="rc-apart">
              {apart.includes(":") ? apart : text(`${apart} giờ`, `${apart} hr`)}
              <span className="sr-only">{text("so với giờ của bạn", "from your time")}</span>
            </span>
          )}
        </li>
      ))}
    </ul>
  )
}
