import type { ReactNode } from "react"
import { useSearchParams } from "react-router"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { useStreamLocale } from "../../../components/stream-locale"
import { gamesText, periodName } from "../../../lib/feed-words"
import type { FeedPeriod } from "../../../lib/game-feed"
import { withParam } from "../../../lib/params"
import type { StatsPart } from "../../../lib/statistics-routes"
import type { StatsData } from "./stats-data"
import { Tip } from "../../../components/stream-tip"
import "./stats-parts.css"

/** The places of the statistics, each named in Vietnamese and in English. */
export const PART_NAMES: Record<StatsPart, readonly [string, string]> = {
  overview: ["Thống kê", "Statistics"],
  heroes: ["Tướng", "Heroes"],
  players: ["Tuyển thủ", "Players"],
  teams: ["Đội", "Teams"],
  games: ["Tìm ván", "Find games"],
  found: ["Các ván", "Games"],
  mvps: ["MVP", "MVPs"],
}

/**
 * What is counted, over the overview of the statistics: the games and their period with what `children` add at the end
 * of the line, then which show no bans.
 */
export function StatsBar({ data, children }: { data: StatsData; children?: ReactNode }) {
  return (
    <div className="tn-stats-bar">
      <StatsScope data={data} />
      {children}
      <BansUnknown data={data} />
    </div>
  )
}

/** Says so where some of the games counted do not show their bans; nothing while all of them do. */
export function BansUnknown({ data: { counted } }: { data: StatsData }) {
  const { text, languageTag } = useStreamLocale()
  const unknown = counted.games - counted.shown
  if (!unknown) return null
  const games = gamesText(unknown, text, languageTag)
  return (
    <p className="tn-stats-unknown">
      {unknown === counted.games
        ? text("Các ván này chưa ghi lượt cấm.", "The bans of these games are not recorded.")
        : text(
            `${games} chưa ghi lượt cấm, nên số lần bị cấm và có mặt chỉ tính phần đã ghi.`,
            `The bans of ${games} are not recorded: bans and presence count only what is.`,
          )}
    </p>
  )
}

/** A stage and the parts of it played under one patch, where the games tell them apart. */
type Stretch = { stage: FeedPeriod; parts: FeedPeriod[] }

function stretchesOf(periods: FeedPeriod[]): Stretch[] {
  const stretches: Stretch[] = []
  for (const period of periods) {
    if (!period.patch) stretches.push({ stage: period, parts: [] })
    else stretches.at(-1)?.parts.push(period)
  }
  return stretches
}

/**
 * What is counted, as a strip of the competition's parts in the order they were played, each as wide as its games:
 * the whole competition first, then each stage, split where a patch changed the game in it. Every part is one press
 * away; pressing the one chosen counts the whole competition again. A phone writes weeks in short ("T2–4").
 */
export function StatsScope({ data: { whole, feed, period } }: { data: StatsData }) {
  const { text, languageTag } = useStreamLocale()
  const compact = usePageLayout() === "compact"
  const [, setParams] = useSearchParams()
  if (whole.periods.length < 2)
    return (
      <p className="tn-stats-scope">
        {text("Số liệu từ ", "Counting ")}
        <b>{gamesText(feed.games.length, text, languageTag)}</b>
      </p>
    )
  const chosen = period?.key ?? null
  const choose = (key: string | null) =>
    setParams((current) => withParam(current, "in", key === chosen ? null : key), {
      replace: true,
      preventScrollReset: true,
    })
  const count = (games: number) => games.toLocaleString(languageTag)
  const named = (item: FeedPeriod) => {
    const name = periodName(item, text, languageTag)
    return compact && item.patch ? name.replace(/^(Tuần|Weeks?) /, (_, word: string) => word[0]!) : name
  }
  return (
    <div className="tn-scope" role="group" aria-label={text("Đếm những ván nào", "Which games to count")}>
      {!compact && <span className="tn-scope-label">{text("Số liệu của", "Counting")}</span>}
      <div className="tn-scope-track">
        <button type="button" className="tn-scope-all" aria-pressed={!chosen} onClick={() => choose(null)}>
          {text("Cả giải", "All")}
          <small>{gamesText(whole.games.length, text, languageTag)}</small>
        </button>
        {stretchesOf(whole.periods).map(({ stage, parts }) => {
          // Counting the whole competition lights only its own button; a stage lights the parts it holds.
          const stageOn = chosen === stage.key
          return (
            <div key={stage.key} className="tn-scope-stage" style={{ flexGrow: stage.games }}>
              {parts.length > 0 && (
                <button
                  type="button"
                  className="tn-scope-stage-name"
                  aria-pressed={chosen === stage.key}
                  onClick={() => choose(stage.key)}
                >
                  {named(stage)}
                  <small>{count(stage.games)}</small>
                </button>
              )}
              <div className="tn-scope-parts">
                {(parts.length ? parts : [stage]).map((part) => (
                  <Tip
                    key={part.key}
                    label={`${periodName(part, text, languageTag)}: ${gamesText(part.games, text, languageTag)}`}
                  >
                    <button
                      type="button"
                      className="tn-scope-part"
                      style={{ flexGrow: part.games }}
                      data-on={stageOn || chosen === part.key || undefined}
                      aria-pressed={chosen === part.key}
                      onClick={() => choose(part.key)}
                    >
                      {named(part)}
                      <small>{count(part.games)}</small>
                    </button>
                  </Tip>
                ))}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
