import { useMemo } from "react"
import { useNavigate } from "react-router"
import { InfoPip } from "@aov/ui/components/info-pip"
import { useStreamLocale } from "../../../components/stream-locale"
import { Tip } from "../../../components/stream-tip"
import { periodName } from "../../../lib/feed-words"
import { readTierLane, tierHelp, tierPeriods, tierRows, tiersHref } from "../../../lib/hero-tiers"
import { playsLane } from "../../../lib/heroes-view"
import { LANES } from "../../../lib/tournament-model"
import { FewGames } from "./fact-few"
import { TierChoices } from "./hero-tier-choices"
import { MoveKey, TierRows } from "./hero-tier-parts"
import { statsOf, type StatsData } from "./stats-data"
import "./stats-tiers.css"

/**
 * Every hero of a competition in tiers, T0 to T4, worked out from how often the teams fought over it in the draft and a
 * little from what it won. It can be narrowed to a lane and to one part of the competition; marks then tell the heroes
 * whose tier changed since the part before it by more than chance. `params` are those of its address.
 */
export function StatsTiers({ data, params }: { data: StatsData; params: URLSearchParams }) {
  const { text, languageTag } = useStreamLocale()
  const navigate = useNavigate()
  const { whole, period } = data
  const periods = useMemo(() => tierPeriods(whole), [whole])
  const at = periods.findIndex(({ key }) => key === period?.key)
  const before = periods[at - 1] ?? null
  const rows = useMemo(() => tierRows(data, before && statsOf(whole, before.key)), [data, whole, before])
  const lanes = useMemo(
    () => LANES.filter((lane) => rows.some(({ heroes }) => heroes.some(({ line }) => playsLane(line, lane)))),
    [rows],
  )
  const asked = readTierLane(params)
  const lane = lanes.find((item) => item === asked) ?? null
  const shown = rows
    .map(({ tier, heroes }) => ({ tier, heroes: lane ? heroes.filter(({ line }) => playsLane(line, lane)) : heroes }))
    .filter(({ heroes }) => heroes.length > 0)
  const moved = shown.some(({ heroes }) => heroes.some(({ move }) => move))
  const names = before && period && [before, period].map((part) => periodName(part, text, languageTag))
  const open = (next: Parameters<typeof tiersHref>[1]) =>
    void navigate(tiersHref(data.view.id, { lane, scope: period?.key, ...next }), { replace: true })
  const help = tierHelp(text)
  return (
    <div className="tn-tier-page">
      <div className="tn-tier-bar">
        <TierChoices
          lanes={lanes}
          lane={lane}
          chooseLane={(next) => open({ lane: next })}
          // A part of too few games that show their bans has no tiers, and is still named where the address asks for it.
          periods={period && at < 0 ? [...periods, period] : periods}
          period={period?.key ?? null}
          choosePeriod={(next) => open({ scope: next })}
        />
        <Tip label={help}>
          <span className="tn-tier-help" role="img" tabIndex={0} aria-label={help}>
            <InfoPip size={14} />
          </span>
        </Tip>
        {moved && names && <MoveKey before={names[0]!} />}
      </div>
      {shown.length > 0 ? (
        <>
          <FewGames games={data.counted.shown} />
          <TierRows
            board={{ data, before: names?.[0], now: names?.[1] }}
            rows={shown.map((row) => ({ row, count: row.heroes.length }))}
          />
        </>
      ) : (
        <p className="tn-quiet" role="status">
          {text("Chưa đủ ván ghi cấm để xếp tier.", "Too few games show their bans for tiers.")}
        </p>
      )}
    </div>
  )
}
