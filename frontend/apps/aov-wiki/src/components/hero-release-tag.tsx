import { useQuery } from "@tanstack/react-query"
import { marketName } from "@aov/ui/lib/locale-text"
import { useWikiContext, useWikiText } from "../context/wiki-context"
import { heroReleasesQuery } from "../lib/hero-api"
import { releaseDateName } from "./release-names"
import { WikiIcon } from "./wiki-icon"
import { WikiTip } from "./wiki-tip"

/**
 * When the hero, or the form being read, came out in the market being read, beside its price: a calendar, the date as
 * precisely as it is known, and a link to the source it rests on. A form has its own day; a hero that holds forms and
 * has none of its own shows its first form's (ADR-053). Nothing shows while no date is recorded.
 */
export function HeroReleaseTag({ heroId, fallbackHeroId }: { heroId: string; fallbackHeroId?: string }) {
  const { region, locale } = useWikiContext()
  const text = useWikiText()
  const { data } = useQuery(heroReleasesQuery(region))
  const releases = data?.releases ?? []
  const release =
    releases.find((entry) => entry.heroId === heroId) ??
    (fallbackHeroId ? releases.find((entry) => entry.heroId === fallbackHeroId) : undefined)
  if (!release) return null
  return (
    <WikiTip
      title={text(`Ra mắt ở ${marketName(region, "vi-VN")}`, `Released in ${marketName(region, "en-US")}`)}
      line={releaseDateName(release, text, locale)}
    >
      <span className="wiki-hero-release">
        <WikiIcon name="season" size={16} />
        <span className="wiki-hero-release-word">{text("Ra mắt", "Released")}</span>
        <time dateTime={release.releasedOn}>{releaseDateName(release, text, locale)}</time>
        {release.sourceUrl && (
          <a
            className="wiki-hero-release-source"
            href={release.sourceUrl}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={text("Nguồn của ngày ra mắt", "Source of the release date")}
          >
            {text("Nguồn", "Source")}
            <WikiIcon name="external" size={12} />
          </a>
        )}
      </span>
    </WikiTip>
  )
}
