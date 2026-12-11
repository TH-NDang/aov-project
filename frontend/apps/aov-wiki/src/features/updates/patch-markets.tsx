import { countryReferenceFlag } from "@aov/ui/lib/country-references"
import { marketName } from "@aov/ui/lib/locale-text"
import { WikiIcon } from "../../components/wiki-icon"
import { useWikiContext, useWikiText } from "../../context/wiki-context"
import { sourceName, sourcesByMarket, type PatchSourceLink } from "../../lib/patch-sources"
import type { PatchMarketRelease } from "../../lib/updates-api"
import "./patch-markets.css"

const LANGUAGE_NAMES: Record<string, readonly [string, string]> = {
  vi: ["Tiếng Việt", "Vietnamese"],
  en: ["Tiếng Anh", "English"],
  th: ["Tiếng Thái", "Thai"],
  zh: ["Tiếng Trung phồn thể", "Traditional Chinese"],
  id: ["Tiếng Indonesia", "Indonesian"],
}

/** The order markets are listed in after the reader's own. */
const MARKET_ORDER = ["VN", "TH", "TW", "ID"]

/** A market's release on its own clock: the day, and the hour when it is known. */
function localParts(release: PatchMarketRelease, locale: string) {
  if (release.effectiveOn) {
    const [year, month, day] = release.effectiveOn.split("-").map(Number)
    const date = new Date(Date.UTC(year, month - 1, day, 12))
    return {
      day: new Intl.DateTimeFormat(locale, {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        timeZone: "UTC",
      }).format(date),
      time: null,
    }
  }
  if (!release.effectiveAt) return null
  const at = new Date(release.effectiveAt)
  const zone = { timeZone: release.timeZone }
  return {
    day: new Intl.DateTimeFormat(locale, { day: "2-digit", month: "2-digit", year: "numeric", ...zone }).format(at),
    time: new Intl.DateTimeFormat(locale, { hour: "2-digit", minute: "2-digit", hourCycle: "h23", ...zone }).format(at),
  }
}

/** Whole calendar days between two releases, each read on its own market's calendar. */
function dayOf(release: PatchMarketRelease) {
  if (release.effectiveOn) return Date.parse(`${release.effectiveOn}T00:00:00Z`)
  if (!release.effectiveAt) return null
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: release.timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(release.effectiveAt))
  return Date.parse(`${parts}T00:00:00Z`)
}

/**
 * When each market got the patch and where it published its notes (ADR-038), as one row of chips in the page's head:
 * a market's flag, name and day, the reader's own market first, a market that came earlier or later saying by how many
 * days, and its pages as small links inside its chip. Pages of no market follow as chips of their own. When the head
 * already states the reader's day, a market that got the patch that same day leaves its day out (its hour stays).
 */
export function PatchMarketChips({
  markets,
  sources,
  headDay = false,
}: {
  markets: readonly PatchMarketRelease[]
  sources: readonly PatchSourceLink[]
  /** The page's head says the day the reader's market got the patch. */
  headDay?: boolean
}) {
  const { locale, region } = useWikiContext()
  const text = useWikiText()
  const english = locale.startsWith("en")
  const groups = sourcesByMarket([...sources], region)
  const codes = [
    ...new Set([
      ...groups.map((group) => group.region).filter((code): code is string => !!code),
      ...markets.map((market) => market.region),
    ]),
  ]
  const own = region && codes.includes(region) ? region : null
  const rank = (code: string) => (MARKET_ORDER.indexOf(code) === -1 ? 99 : MARKET_ORDER.indexOf(code))
  codes.sort((a, b) => Number(b === own) - Number(a === own) || rank(a) - rank(b))
  const anchor = markets.find((release) => release.region === (own ?? "VN")) ?? markets[0]
  const anchorDay = anchor ? dayOf(anchor) : null
  const other = groups.find((group) => group.region === null)?.links ?? []
  const title = text("Phát hành và nguồn", "Release and sources")
  if (!codes.length && !other.length) return null

  // A patch with one unnamed page of no market calls it the source, rather than by the site's address.
  const lone = !codes.length && other.length === 1 && !other[0].label.trim()
  const pageLink = (link: PatchSourceLink, named: boolean) => {
    const language = link.locale ? LANGUAGE_NAMES[link.locale.split("-")[0]] : undefined
    const name = lone ? text("Nguồn công bố", "Publication source") : sourceName(link)
    return (
      <a
        key={link.url}
        href={link.url}
        target="_blank"
        rel="noopener noreferrer"
        hrefLang={link.locale ?? undefined}
        title={named ? (language?.[english ? 1 : 0] ?? undefined) : name}
        aria-label={named ? undefined : name}
      >
        {named && name}
        <WikiIcon name="open" size={14} />
      </a>
    )
  }

  return (
    <ul className="wiki-patch-markets" aria-label={title}>
      {codes.map((code) => {
        const release = markets.find((entry) => entry.region === code)
        const parts = release ? localParts(release, locale) : null
        const day = release ? dayOf(release) : null
        const lead = day !== null && anchorDay !== null && release !== anchor ? (day - anchorDay) / 86_400_000 : 0
        const links = groups.find((group) => group.region === code)?.links ?? []
        const flag = countryReferenceFlag(code)
        return (
          <li key={code} className="wiki-patch-market" data-own={code === own || undefined}>
            {flag ? <img src={flag} alt="" /> : <WikiIcon name="globe" size={14} />}
            <span className="wiki-patch-market-name">{marketName(code, locale)}</span>
            {parts && headDay && lead === 0 && day !== null && day === anchorDay ? (
              parts.time && (
                <span className="wiki-patch-market-when">
                  <b>{parts.time}</b>
                </span>
              )
            ) : parts ? (
              <span className="wiki-patch-market-when">
                <time dateTime={release?.effectiveAt ?? release?.effectiveOn ?? undefined}>{parts.day}</time>
                {parts.time && <b>{parts.time}</b>}
                {lead !== 0 && (
                  <small>
                    {lead < 0
                      ? text(`sớm ${-lead} ngày`, `${-lead} days earlier`)
                      : text(`muộn ${lead} ngày`, `${lead} days later`)}
                  </small>
                )}
              </span>
            ) : (
              // A patch with no release anywhere yet (one still on test) names no day for any market.
              markets.length > 0 && (
                <span className="wiki-patch-market-when" data-unknown="">
                  {text("Chưa rõ ngày", "Date unknown")}
                </span>
              )
            )}
            {links.map((link) => pageLink(link, links.length > 1))}
          </li>
        )
      })}
      {other.map((link) => (
        <li key={link.url} className="wiki-patch-market" data-page="">
          {pageLink(link, true)}
        </li>
      ))}
    </ul>
  )
}
