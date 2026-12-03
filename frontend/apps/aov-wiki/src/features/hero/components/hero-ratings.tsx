import { gameplayIcons } from "@aov/ui/components/gameplay-icons"
import { heroRatingRows } from "@aov/ui/lib/hero-rating-scale"
import { useWikiContext, wikiText } from "../../../context/wiki-context"
import type { HeroDetail } from "../../../lib/hero-api"

/**
 * The summary ratings from the hero profile, one tile each: the label, the score (difficulty also as a word), then the
 * game's segments. They describe the hero in general and are not raw combat stats.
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
        <div key={row.key} data-rating={row.key}>
          <dt>
            <row.Icon size={16} />
            {row.label}
          </dt>
          <dd>
            <span className="wiki-hero-rating-value">
              {row.word && <span className="wiki-hero-rating-word">{wikiText(locale, row.word[0], row.word[1])}</span>}
              <strong>{row.value.toLocaleString(locale)}</strong>/{maximum}
            </span>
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
      ))}
    </dl>
  )
}
