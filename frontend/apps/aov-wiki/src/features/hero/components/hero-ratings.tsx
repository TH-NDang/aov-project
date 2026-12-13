import { gameplayIcons } from "@aov/ui/components/gameplay-icons"
import { heroRatingRows } from "@aov/ui/lib/hero-rating-scale"
import { useWikiContext, wikiText } from "../../../context/wiki-context"
import type { HeroDetail } from "../../../lib/hero-api"
import { WikiTip } from "../../../components/wiki-tip"

/**
 * The summary ratings from the hero profile in one strip: each its label over the game's segments, difficulty with its
 * word beside the label. The score itself is the meter's and the cell's title. They describe the hero in general and
 * are not raw combat stats.
 */
export function HeroRatings({ ratings }: { ratings: NonNullable<HeroDetail["content"]["overviewRatings"]> }) {
  const { locale } = useWikiContext()
  const rows = heroRatingRows(ratings).flatMap((row) =>
    row.value == null
      ? []
      : [{ ...row, value: row.value, label: wikiText(locale, row.vi, row.en), Icon: gameplayIcons[row.icon] }],
  )
  if (!rows.length) return null
  const maximum = rows[0]!.maximum
  return (
    <dl
      className="wiki-hero-ratings"
      aria-label={wikiText(locale, `Đánh giá trên thang ${maximum}`, `Rated out of ${maximum}`)}
    >
      {rows.map((row) => (
        <WikiTip key={row.key} title={row.label} line={`${row.value.toLocaleString(locale)}/${maximum}`}>
          <div data-rating={row.key}>
            <dt>
              <row.Icon size={15} />
              {row.label}
            </dt>
            <dd>
              {row.word && <span className="wiki-hero-rating-word">{wikiText(locale, row.word[0], row.word[1])}</span>}
              <span
                role="meter"
                aria-label={row.label}
                aria-valuemin={0}
                aria-valuemax={maximum}
                aria-valuenow={row.value}
                className="wiki-hero-rating-track"
              >
                {Array.from({ length: maximum }, (_, index) => (
                  <span key={index}>
                    <span style={{ width: `${Math.max(0, Math.min(1, row.value - index)) * 100}%` }} />
                  </span>
                ))}
              </span>
            </dd>
          </div>
        </WikiTip>
      ))}
    </dl>
  )
}
