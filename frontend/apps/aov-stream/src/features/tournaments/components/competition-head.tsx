import type { ReactNode, RefObject } from "react"
import { TierEmblem } from "@aov/ui/components/tier-emblem"
import type { CompetitionView } from "@aov/community-contracts"
import { prizeLedger } from "@aov/community-contracts/prize-money"
import { LocalPrizeText } from "@aov/ui/components/local-money"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { dayRange } from "../../../components/community-ui"
import { CompetitionLogo, StatusBadge } from "../../../components/competition-card"
import { RegionMark } from "../../../components/region-mark"
import { Stage } from "../../../components/stage"
import { StreamIcon } from "../../../components/stream-icon"
import { useStreamLocale } from "../../../components/stream-locale"
import { competitionRegionName } from "../../../lib/competition-filters"
import { codeName, competitionStatus, TIER_MEANINGS, TIER_NAMES } from "../../../lib/competition-model"
import { prizeMoney } from "../../../lib/prize-model"
import { shortCompetitionName } from "../../../lib/season-name"
import { PhaseMeter, type StageDoor } from "./phase-meter"
import { RegionCircuit } from "./region-circuit"
import { Tip } from "../../../components/stream-tip"
import { WayBack, type Place } from "../../../components/place-trail"
import { SeasonSwitch } from "./season-switch"
import "./competition-head.css"

/**
 * The head of a competition: its cover, the circuit it is a season of, its logo, what it is and when, and how far it
 * has come. The cover is the season's own picture, else its circuit's; without either the logo lights the stage. The
 * champion and the stages in full are the page's own: the overview leads with the one, the schedule holds the other.
 * An event with parts, such as a wildcard, names them in one row under its facts, and so does each part.
 */
export function CompetitionHead({
  view,
  up,
  head,
  stages,
  actions,
  parts,
}: {
  view: CompetitionView
  /** The page above; a phone has a bar of its own with the way back instead. */
  up: Place
  head: RefObject<HTMLDivElement | null>
  stages: StageDoor
  /** The competition's buttons, such as Follow. */
  actions?: ReactNode
  /** The row of the main event and its parts, for one that has parts. */
  parts?: ReactNode
}) {
  const { text, languageTag, eventName } = useStreamLocale()
  const compact = usePageLayout() === "compact"
  const { tournament, plan, circuit } = view.content
  const cover = tournament.coverUrl || circuit?.coverUrl
  const status = competitionStatus(view.content)
  const tier = codeName(TIER_NAMES, tournament.tier, text)
  // A phone has room for the short name, such as "AIC 2026", with the whole one under it, and Follow beside it.
  const short = eventName(shortCompetitionName(view))
  const brief = compact && short !== tournament.name
  // Without a pool written out, the prize lines tell it, the scores of matches counted by the matches of the plan. A sum
  // that is not settled yet, or leaves out an award paid to each player, says so.
  const prizes = prizeLedger(plan, view.content.resolved).total
  const prizeSum = prizes.least
  return (
    <div ref={head} data-place-head="" data-status={status ?? undefined}>
      <Stage
        tint={tournament.name}
        lights={[{ src: tournament.logoUrl, darkSrc: tournament.logoDarkUrl, at: "left" }]}
        picture={cover}
        bleeds
        className="tn-head"
      >
        <header className="tn-head-main">
          <span data-place-mark="">
            <CompetitionLogo
              name={tournament.name}
              url={tournament.logoUrl}
              darkUrl={tournament.logoDarkUrl}
              circuit={view.content.circuit}
              size="head"
            />
          </span>
          <div className="tn-head-title">
            {(circuit || !compact) && (
              <p className="tn-head-circuit">
                {!compact && <WayBack up={up} />}
                {circuit && <span>{text("Thuộc hệ thống giải", "A season of")}</span>}
                {!circuit ? null : circuit.published ? (
                  <RegionCircuit
                    view={view}
                    circuit={{
                      id: circuit.id,
                      kind: "CIRCUIT",
                      name: circuit.name,
                      path: `/pages/${circuit.code}`,
                      shortName: circuit.shortName ?? undefined,
                    }}
                    label={eventName(circuit.shortName || circuit.name)}
                    small
                  />
                ) : (
                  <b>{eventName(circuit.shortName || circuit.name)}</b>
                )}
              </p>
            )}
            <div className="tn-head-name">
              <Tip label={tournament.name} cut>
                <h1>{brief ? short : eventName(tournament.name)}</h1>
              </Tip>
              {compact ? (
                actions && <div className="tn-head-actions">{actions}</div>
              ) : (
                <SeasonSwitch view={view} bare />
              )}
            </div>
            {brief && <p className="tn-head-whole">{tournament.name}</p>}
            <div className="tn-head-facts">
              <StatusBadge status={status} tone="banner" />
              <Tip label={text("Ngày diễn ra", "Dates")}>
                <span>
                  <StreamIcon name="calendar" size={15} />
                  {dayRange(tournament.startsOn, tournament.endsOn)}
                </span>
              </Tip>
              {plan.entrants.length > 0 && (
                <Tip label={text("Số đội tham dự", "Teams taking part")}>
                  <span>
                    <StreamIcon name="users" size={15} />
                    {text(
                      `${plan.entrants.length} đội`,
                      `${plan.entrants.length} ${plan.entrants.length === 1 ? "team" : "teams"}`,
                    )}
                  </span>
                </Tip>
              )}
              {tournament.region && (
                <Tip label={text("Khu vực", "Region")}>
                  <span>
                    <RegionMark code={tournament.region} />
                    {competitionRegionName(tournament.region, languageTag)}
                  </span>
                </Tip>
              )}
              {tier && (
                <Tip label={codeName(TIER_MEANINGS, tournament.tier, text)}>
                  <span>
                    <TierEmblem tier={tournament.tier} size={20} label={tier} />
                    <span aria-hidden="true">{tier}</span>
                  </span>
                </Tip>
              )}
              {plan.prizePool ? (
                <span>
                  <StreamIcon name="trophy" size={15} />
                  <LocalPrizeText
                    text={plan.prizePool}
                    currency={plan.currency}
                    on={tournament.endsOn ?? tournament.startsOn}
                    locale={languageTag}
                  />
                </span>
              ) : (
                prizeSum > 0 && (
                  <span>
                    <StreamIcon name="trophy" size={15} />
                    {prizeMoney(prizeSum, plan.currency, languageTag)}
                    {!prizes.whole && "+"}
                  </span>
                )
              )}
            </div>
            {parts}
          </div>
          <div className="tn-head-end">
            <PhaseMeter view={view} door={stages} />
            {actions && !compact && <div className="tn-head-actions">{actions}</div>}
          </div>
        </header>
      </Stage>
    </div>
  )
}
