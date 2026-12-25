import { useMemo } from "react"
import { Link } from "react-router"
import { MetaFacts } from "@aov/ui/components/meta-facts"
import { libraryThumbnail } from "@aov/ui/lib/video-library"
import { WikiIcon } from "../../components/wiki-icon"
import { useWikiContext, useWikiText } from "../../context/wiki-context"
import {
  PASS_VIDEO_KINDS,
  passLeadHero,
  passMonth,
  passOpenMonth,
  passVideoKindName,
  passYear,
  type BattlePass,
} from "../../lib/battle-pass"
import { passTitle } from "../../lib/battle-pass-meta"
import type { SkinEntry } from "../../lib/skin-api"
import { coverPictures, PassCover } from "./pass-cover"
import type { PeekHero } from "./prize-peek"
import "./pass-index.css"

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
 * What a pass holds, in one line: its reward skins by name, the most valuable first as its cover shows them, after the
 * hero that leads it if one does, the earlier passes it offered the skins of again, or the kinds of its videos.
 */
function insideOf(
  pass: BattlePass<SkinEntry>,
  heroes: Map<string, PeekHero>,
  locale: string,
  text: ReturnType<typeof useWikiText>,
) {
  const again = pass.season?.again
  if (again && !pass.skins.length)
    return text(
      `Chọn lại trang phục Sổ sứ mệnh ${again.from}–${again.to}`,
      `Skins of passes ${again.from}–${again.to} again`,
    )
  const rewardNames = (pass.season?.rewards ?? [])
    .flatMap(({ prize }) => (prize.kind === "skin" ? [prize.skin.name] : prize.kind === "missing" ? [prize.name] : []))
    .reverse()
  // Skins of one theme share a name (the three rewards of pass 96): each name once.
  const names = [...new Set(rewardNames.length ? rewardNames : pass.skins.map((skin) => skin.name))]
  const code = passLeadHero(pass)
  const hero = code && heroes.get(code)?.hero.name
  if (hero) names.unshift(text(`Tướng ${hero}`, `Hero ${hero}`))
  if (names.length) return names.join(", ")
  return PASS_VIDEO_KINDS.filter((kind) => kind !== "other" && pass.videos.some((row) => row.kind === kind))
    .map((kind) => passVideoKindName(kind, locale))
    .join(", ")
}

/**
 * One pass as a card that shows what is inside before it is opened: its cover (`PassCover`), or for a pass whose skins
 * the Wiki lacks the still of its lead video, then its number in a socket beside its theme and the month it opened, and
 * what it holds. The pass on the stage is lit.
 */
function PassCard({
  pass,
  heroes,
  lit,
  onPick,
}: {
  pass: BattlePass<SkinEntry>
  heroes: Map<string, PeekHero>
  lit: boolean
  onPick: () => void
}) {
  const { locale, href } = useWikiContext()
  const text = useWikiText()
  const pictures = coverPictures(pass, heroes)
  const lead = pass.videos[0]?.video ?? pass.shorts[0]
  const count = pass.videos.length + pass.shorts.length
  const inside = insideOf(pass, heroes, locale, text)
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
      data-cover={pictures.length ? "skins" : lead ? "video" : "none"}
    >
      <span className="wiki-pass-card-cover" aria-hidden="true">
        {pictures.length ? (
          <PassCover pictures={pictures} frameWidth={128} />
        ) : lead ? (
          <img src={libraryThumbnail(lead.id, "mq")} alt="" loading="lazy" decoding="async" />
        ) : (
          <WikiIcon name="battlePass" size={36} />
        )}
        {!pictures.length && lead && (
          <span className="wiki-pass-card-play">
            <WikiIcon name="play" size={14} />
          </span>
        )}
      </span>
      <span className="wiki-pass-card-body">
        <span className="wiki-frame-socket wiki-pass-card-number" data-lit={lit || undefined}>
          {pass.number}
        </span>
        <strong className="wiki-pass-card-name">{passTitle(pass, locale)}</strong>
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
        {inside && <span className="wiki-pass-card-inside">{inside}</span>}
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
  heroes,
  current,
  onPick,
}: {
  passes: readonly BattlePass<SkinEntry>[]
  heroes: Map<string, PeekHero>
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
                <PassCard pass={pass} heroes={heroes} lit={pass.number === current} onPick={onPick} />
              </li>
            ))}
          </ul>
        </div>
      ))}
    </section>
  )
}
