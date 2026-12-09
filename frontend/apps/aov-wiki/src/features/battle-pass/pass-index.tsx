import { useMemo } from "react"
import { Link } from "react-router"
import { WikiIcon } from "../../components/wiki-icon"
import { WikiImage } from "../../components/wiki-image"
import { useWikiContext, useWikiText } from "../../context/wiki-context"
import { passMonth, passYear, type BattlePass } from "../../lib/battle-pass"
import type { SkinEntry } from "../../lib/skin-api"
import { passTitle } from "./pass-stage"
import "./pass-index.css"

/** At most this many hero faces stand on a ticket. */
const FACES = 3

interface YearRow {
  key: string
  year: number | null
  passes: BattlePass<SkinEntry>[]
}

/** The passes under their years, newest first; passes known only from labels close the list. */
function byYear(passes: readonly BattlePass<SkinEntry>[]): YearRow[] {
  const rows = new Map<string, YearRow>()
  for (const pass of passes) {
    const year = passYear(pass.firstAt)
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
 * Every pass by year: a row of year chips, then each year's passes as tickets with the pass's number in a socket, its
 * theme and month, the faces of its skins' heroes and how many videos it has. The pass on the stage is lit; a ticket
 * puts its pass on the stage.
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
  const { locale, href } = useWikiContext()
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
            {row.passes.map((pass) => {
              const lit = pass.number === current
              const heads = [
                ...new Map(
                  pass.skins.flatMap((skin) => {
                    const url = skin.heroHead?.currentVersion?.url
                    return url ? [[skin.heroId, url] as const] : []
                  }),
                ).values(),
              ].slice(0, FACES)
              const count = pass.videos.length + pass.shorts.length
              return (
                <li key={pass.number}>
                  <Link
                    className="wiki-pass-ticket"
                    to={href(`/battle-pass/${pass.number}`)}
                    preventScrollReset
                    aria-current={lit ? "true" : undefined}
                    onClick={onPick}
                  >
                    <span className="wiki-frame-socket wiki-pass-ticket-number" data-lit={lit || undefined}>
                      {pass.number}
                    </span>
                    <span className="wiki-pass-ticket-text">
                      <strong>{passTitle(pass, text)}</strong>
                      <small>
                        {pass.firstAt ? passMonth(pass.firstAt, locale) : text("Chưa rõ tháng", "Month unknown")}
                      </small>
                    </span>
                    {heads.length > 0 && (
                      <span className="wiki-pass-ticket-faces" aria-hidden="true">
                        {heads.map((url) => (
                          <WikiImage key={url} frameWidth={32} src={url} alt="" placeholder={false} />
                        ))}
                      </span>
                    )}
                    {count > 0 && (
                      <span
                        className="wiki-pass-ticket-count"
                        title={text(`${count} video`, `${count} ${count === 1 ? "video" : "videos"}`)}
                      >
                        <WikiIcon name="play" size={12} />
                        {count}
                      </span>
                    )}
                  </Link>
                </li>
              )
            })}
          </ul>
        </div>
      ))}
    </section>
  )
}
