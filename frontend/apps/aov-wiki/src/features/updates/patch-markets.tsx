import { useEffect, useRef, useState, type PointerEvent } from "react"
import { Popover, PopoverContent, PopoverTrigger } from "@aov/ui/components/public-overlay"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { countryReferenceFlag } from "@aov/ui/lib/country-references"
import { marketName, wordsIn } from "@aov/ui/lib/locale-text"
import { dateFormat } from "@aov/ui/lib/time-zone"
import { WikiIcon } from "../../components/wiki-icon"
import { useWikiContext, useWikiText } from "../../context/wiki-context"
import { marketRank } from "../../lib/market-order"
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

/** A market's release on its own clock: the day, and the hour when it is known. */
function localParts(release: PatchMarketRelease, locale: string) {
  if (release.effectiveOn) {
    const [year, month, day] = release.effectiveOn.split("-").map(Number)
    const date = new Date(Date.UTC(year, month - 1, day, 12))
    return {
      day: dateFormat(locale, {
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
    day: dateFormat(locale, { day: "2-digit", month: "2-digit", year: "numeric", ...zone }).format(at),
    time: dateFormat(locale, { hour: "2-digit", minute: "2-digit", hourCycle: "h23", ...zone }).format(at),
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

/** How long the pointer rests on the regions before their card opens, and how long it may be away before it closes. */
const HOVER_OPENS = 90
const HOVER_CLOSES = 220

function Flag({ code }: { code: string }) {
  const flag = countryReferenceFlag(code)
  return flag ? <img className="wiki-patch-flag" src={flag} alt="" /> : <WikiIcon name="globe" size={16} />
}

/** A page of the official notes, named as the patch keeps it. */
function SourceLink({ link, name }: { link: PatchSourceLink; name?: string }) {
  const { locale } = useWikiContext()
  const language = link.locale ? LANGUAGE_NAMES[link.locale.split("-")[0]] : undefined
  return (
    <a
      className="wiki-patch-source"
      href={link.url}
      target="_blank"
      rel="noopener noreferrer"
      hrefLang={link.locale ?? undefined}
    >
      <span lang={name ? undefined : (link.locale ?? undefined)}>{name ?? sourceName(link)}</span>
      {language && <span className="sr-only">({wordsIn(locale, language)})</span>}
      <WikiIcon name="open" size={14} />
    </a>
  )
}

/**
 * When each market got the patch and where it published its notes (ADR-038), behind one item of the page's head: the
 * flags of the markets, which open a card with a row each. A mouse opens it by resting on the flags; a press or a key
 * opens it everywhere, on a phone as a sheet. The reader's own market comes first, a market that got the patch earlier
 * or later says by how many days, and pages of no market end the card. A patch that knows no market but has one page
 * shows that page instead.
 */
export function PatchMarkets({
  markets,
  sources,
}: {
  markets: readonly PatchMarketRelease[]
  sources: readonly PatchSourceLink[]
}) {
  const { locale, region } = useWikiContext()
  const text = useWikiText()
  const wide = usePageLayout() === "wide"
  const [open, setOpen] = useState(false)
  // Whether the pointer opened the card by resting there: a press then keeps it open instead of closing it.
  const rested = useRef(false)
  const waiting = useRef(0)
  useEffect(() => () => window.clearTimeout(waiting.current), [])

  const groups = sourcesByMarket([...sources], region)
  const codes = [
    ...new Set([
      ...groups.map((group) => group.region).filter((code): code is string => !!code),
      ...markets.map((market) => market.region),
    ]),
  ]
  const own = region && codes.includes(region) ? region : null
  codes.sort((a, b) => marketRank(a, own) - marketRank(b, own))
  const anchor = markets.find((release) => release.region === (own ?? "VN")) ?? markets[0]
  const anchorDay = anchor ? dayOf(anchor) : null
  const other = groups.find((group) => group.region === null)?.links ?? []
  if (!codes.length && !other.length) return null
  if (!codes.length && other.length === 1)
    return (
      <SourceLink
        link={other[0]}
        name={other[0].label.trim() ? undefined : text("Nguồn công bố", "Publication source")}
      />
    )

  const later = (opens: boolean, wait: number) => {
    window.clearTimeout(waiting.current)
    waiting.current = window.setTimeout(() => {
      if (opens) rested.current = true
      setOpen(opens)
    }, wait)
  }
  const pointer = {
    onPointerEnter: (event: PointerEvent) => {
      if (!wide || event.pointerType !== "mouse") return
      if (open) window.clearTimeout(waiting.current)
      else later(true, HOVER_OPENS)
    },
    onPointerLeave: (event: PointerEvent) => {
      if (!wide || event.pointerType !== "mouse") return
      if (!open || rested.current) later(false, HOVER_CLOSES)
    },
  }
  const title = codes.length ? text("Phát hành theo khu vực", "Release by region") : text("Nguồn", "Sources")

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        window.clearTimeout(waiting.current)
        rested.current = false
        setOpen(next)
      }}
    >
      <PopoverTrigger asChild>
        <button
          type="button"
          className="wiki-patch-regions"
          {...pointer}
          onClick={(event) => {
            if (!open || !rested.current) return
            rested.current = false
            event.preventDefault()
          }}
        >
          {codes.length > 0 && (
            <span className="wiki-patch-regions-flags" aria-hidden="true">
              {codes.map((code) => (
                <Flag key={code} code={code} />
              ))}
            </span>
          )}
          <span className={codes.length ? "sr-only" : undefined}>
            {codes.length
              ? text(`${codes.length} khu vực`, codes.length === 1 ? "1 region" : `${codes.length} regions`)
              : text(`${other.length} trang`, `${other.length} pages`)}
          </span>
          <WikiIcon name="down" size={14} />
        </button>
      </PopoverTrigger>
      <PopoverContent
        className="wiki-patch-regions-card"
        drawerTitle={title}
        align="start"
        sideOffset={8}
        collisionPadding={12}
        aria-label={title}
        {...pointer}
        // A card the pointer opened leaves the focus where the reader has it.
        onOpenAutoFocus={(event) => rested.current && event.preventDefault()}
        onCloseAutoFocus={(event) => rested.current && event.preventDefault()}
      >
        <ul>
          {codes.map((code) => {
            const release = markets.find((entry) => entry.region === code)
            const parts = release ? localParts(release, locale) : null
            const day = release ? dayOf(release) : null
            const lead = day !== null && anchorDay !== null && release !== anchor ? (day - anchorDay) / 86_400_000 : 0
            const links = groups.find((group) => group.region === code)?.links ?? []
            return (
              <li key={code} data-own={code === own || undefined}>
                <Flag code={code} />
                <b>{marketName(code, locale)}</b>
                {parts ? (
                  <span className="wiki-patch-region-when">
                    <time dateTime={release?.effectiveAt ?? release?.effectiveOn ?? undefined}>{parts.day}</time>
                    {parts.time && <span>{parts.time}</span>}
                  </span>
                ) : (
                  // A patch with no release anywhere yet (one still on test) names no day for any market.
                  markets.length > 0 && (
                    <span className="wiki-patch-region-when" data-unknown="">
                      {text("Chưa rõ ngày", "Date unknown")}
                    </span>
                  )
                )}
                {lead !== 0 && (
                  <small data-early={lead < 0 || undefined}>
                    {lead < 0
                      ? text(`sớm ${-lead} ngày`, `${-lead} days earlier`)
                      : text(`muộn ${lead} ngày`, `${lead} days later`)}
                  </small>
                )}
                {links.length > 0 && (
                  <span className="wiki-patch-region-links">
                    {links.map((link) => (
                      <SourceLink key={link.url} link={link} />
                    ))}
                  </span>
                )}
              </li>
            )
          })}
          {other.length > 0 && (
            <li data-pages="">
              <WikiIcon name="globe" size={16} />
              <span className="wiki-patch-region-links">
                {other.map((link) => (
                  <SourceLink key={link.url} link={link} />
                ))}
              </span>
            </li>
          )}
        </ul>
      </PopoverContent>
    </Popover>
  )
}
