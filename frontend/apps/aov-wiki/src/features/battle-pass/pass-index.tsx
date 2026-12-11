import { useMemo, type CSSProperties } from "react"
import { Link } from "react-router"
import { MetaFacts } from "@aov/ui/components/meta-facts"
import { libraryThumbnail } from "@aov/ui/lib/video-library"
import { WikiIcon } from "../../components/wiki-icon"
import { WikiImage } from "../../components/wiki-image"
import { useWikiContext, useWikiText } from "../../context/wiki-context"
import {
  PASS_VIDEO_KINDS,
  passMonth,
  passOpenMonth,
  passVideoKindName,
  passYear,
  type BattlePass,
} from "../../lib/battle-pass"
import type { SkinEntry } from "../../lib/skin-api"
import { passTitle } from "./pass-stage"
import "./pass-index.css"

/** At most this many reward portraits make a card's cover. */
const COVER_SKINS = 3

interface YearRow {
  key: string
  year: number | null
  passes: BattlePass<SkinEntry>[]
}

/** The passes under their years, newest first; passes known only from labels close the list. */
function byYear(passes: readonly BattlePass<SkinEntry>[]): YearRow[] {
  const rows = new Map<string, YearRow>()
  for (const pass of passes) {
    const year = passYear(pass)
    const key = year === null ? "none" : String(year)
    const row = rows.get(key) ?? { key, year, passes: [] }
    row.passes.push(pass)
    rows.set(key, row)
  }
  return [...rows.values()].sort((a, b) => (b.year ?? -1) - (a.year ?? -1))
}

/** Where a year's heading is, for the chips that jump to it. */
const headingOf = (key: string) => document.getElementById(`wiki-pass-year-${key}`)

/**
 * One pass as a card that shows what is inside before it is opened: its reward skins side by side as the cover (or,
 * for a pass whose skins the Wiki lacks, the still of its lead video), the number in a socket on the cover's edge, the
 * theme, its reward skins by name (or the kinds of its videos), then the month it opened and its number of videos. The
 * pass on the stage is lit.
 */
function PassCard({ pass, lit, onPick }: { pass: BattlePass<SkinEntry>; lit: boolean; onPick: () => void }) {
  const { locale, href } = useWikiContext()
  const text = useWikiText()
  const covers = pass.skins
    .flatMap((skin) => {
      const url = skin.portrait?.currentVersion?.url ?? skin.head?.currentVersion?.url
      return url ? [{ skin, url }] : []
    })
    .slice(0, COVER_SKINS)
  const lead = pass.videos[0]?.video ?? pass.shorts[0]
  const count = pass.videos.length + pass.shorts.length
  const kinds = PASS_VIDEO_KINDS.filter((kind) => kind !== "other" && pass.videos.some((row) => row.kind === kind)).map(
    (kind) => passVideoKindName(kind, locale),
  )
  const rewardNames = (pass.season?.rewards ?? []).flatMap(({ prize }) =>
    prize.kind === "skin" ? [prize.skin.name] : prize.kind === "missing" ? [prize.name] : [],
  )
  // Skins of one theme share a name (the three rewards of pass 96): each name once.
  const names = [...new Set(rewardNames.length ? rewardNames : pass.skins.map((skin) => skin.name))]
  const inside = names.length ? names.join(", ") : kinds.join(", ")
  const month = pass.season
    ? passOpenMonth(pass.season.from, locale)
    : pass.firstAt
      ? passMonth(pass.firstAt, locale)
      : text("Chưa rõ", "Unknown")
  return (
    <Link
      className="wiki-pass-card"
      to={href(`/battle-pass/${pass.number}`)}
      preventScrollReset
      aria-current={lit ? "true" : undefined}
      onClick={onPick}
      data-cover={covers.length ? "skins" : lead ? "video" : "none"}
    >
      <span className="wiki-pass-card-cover" aria-hidden="true">
        {covers.length ? (
          <span className="wiki-pass-card-skins" style={{ "--cover-count": covers.length } as CSSProperties}>
            {covers.map(({ skin, url }) => (
              <WikiImage key={skin.skinKey} frameWidth={140} src={url} alt="" loading="lazy" decoding="async" />
            ))}
          </span>
        ) : lead ? (
          <img src={libraryThumbnail(lead.id, "mq")} alt="" loading="lazy" decoding="async" />
        ) : (
          <WikiIcon name="battlePass" size={36} />
        )}
        {!covers.length && lead && (
          <span className="wiki-pass-card-play">
            <WikiIcon name="play" size={14} />
          </span>
        )}
      </span>
      <span className="wiki-pass-card-body">
        <span className="wiki-frame-socket wiki-pass-card-number" data-lit={lit || undefined}>
          {pass.number}
        </span>
        <strong className="wiki-pass-card-name">{passTitle(pass, text)}</strong>
        {inside && <span className="wiki-pass-card-inside">{inside}</span>}
        <MetaFacts
          className="wiki-pass-card-facts"
          look="icons"
          oneLine
          facts={[
            {
              key: "month",
              label: text("Tháng", "Month"),
              icon: <WikiIcon name="season" size={13} />,
              value: month,
            },
            count > 0 && {
              key: "videos",
              label: text("Video", "Videos"),
              icon: <WikiIcon name="play" size={12} />,
              value: count,
            },
          ]}
        />
      </span>
    </Link>
  )
}

/**
 * Every pass by year: a row of year chips, then each year's passes as cards (`PassCard`). A card puts its pass on the
 * stage.
 */
export function PassIndex({
  passes,
  current,
  onPick,
}: {
  passes: readonly BattlePass<SkinEntry>[]
  current: number | undefined
  onPick: () => void
}) {
  const text = useWikiText()
  const years = useMemo(() => byYear(passes), [passes])
  const yearName = (row: YearRow) => (row.year === null ? text("Chưa rõ", "Unknown") : String(row.year))

  function jump(key: string) {
    const heading = headingOf(key)
    if (!heading) return
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
    heading.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" })
  }

  return (
    <section className="wiki-pass-index" aria-labelledby="wiki-pass-index-title">
      <header className="wiki-pass-index-head">
        <h2 id="wiki-pass-index-title">
          {text("Các mùa", "All passes")} <small>{passes.length}</small>
        </h2>
        {years.length > 1 && (
          <div className="wiki-pass-years" role="group" aria-label={text("Đến năm", "Go to year")}>
            {years.map((row) => (
              <button key={row.key} type="button" onClick={() => jump(row.key)}>
                {yearName(row)}
              </button>
            ))}
          </div>
        )}
      </header>
      {years.map((row) => (
        <div key={row.key} className="wiki-pass-year">
          <h3 id={`wiki-pass-year-${row.key}`}>
            {yearName(row)}
            <small>{text(`${row.passes.length} mùa`, `${row.passes.length} passes`)}</small>
          </h3>
          <ul>
            {row.passes.map((pass) => (
              <li key={pass.number}>
                <PassCard pass={pass} lit={pass.number === current} onPick={onPick} />
              </li>
            ))}
          </ul>
        </div>
      ))}
    </section>
  )
}
