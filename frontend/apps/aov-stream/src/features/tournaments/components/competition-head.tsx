import type { ReactNode, RefObject } from "react"
import { TierEmblem } from "@aov/ui/components/tier-emblem"
import type { CompetitionView } from "@aov/community-contracts"
import { prizeTotal } from "@aov/community-contracts/prize-lines"
import { LocalPrizeText } from "@aov/ui/components/local-money"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { dayRange } from "../../../components/community-ui"
import { CompetitionLogo, StatusBadge } from "../../../components/competition-card"
import { RegionMark } from "../../../components/region-mark"
import { Stage } from "../../../components/stage"
import { StreamIcon } from "../../../components/stream-icon"
import { useStreamLocale } from "../../../components/stream-locale"
import { competitionRegionName } from "../../../lib/competition-filters"
import { codeName, competitionStatus, TIER_NAMES } from "../../../lib/competition-model"
import { shortCompetitionName } from "../../../lib/season-name"
import { PhaseMeter, type StageDoor } from "./phase-meter"
import { prizeMoney } from "./prize-board"
import "./competition-head.css"

/**
 * The head of a competition: where it stands, its logo, what it is and when, and how far it has come. The champion
 * and the stages in full are the page's own: the overview leads with the one, the standings tab holds the other.
 */
export function CompetitionHead({
  view,
  trail,
  head,
  stages,
  actions,
}: {
  view: CompetitionView
  trail: ReactNode
  head: RefObject<HTMLDivElement | null>
  stages: StageDoor
  /** The competition's buttons, such as Follow. */
  actions?: ReactNode
}) {
  const { text, languageTag } = useStreamLocale()
  const compact = usePageLayout() === "compact"
  const { tournament, plan } = view.content
  const status = competitionStatus(view.content)
  const tier = codeName(TIER_NAMES, tournament.tier, text)
  // A phone has room for the short name, such as "AIC 2026", with the whole one under it, and Follow beside it.
  const short = shortCompetitionName(view)
  const brief = compact && short !== tournament.name
  // Without a pool written out, the prize lines tell it; one paid to each player leaves the sum short, so it says so.
  const prizes = prizeTotal(plan.prizes ?? [])
  const prizeSum = prizes.sum
  return (
    <div ref={head} data-place-head="">
      <Stage
        tint={tournament.name}
        lights={[{ src: tournament.logoUrl, darkSrc: tournament.logoDarkUrl, at: "left" }]}
        bleeds
        className="tn-head"
      >
        <div className="tn-head-trail">{trail}</div>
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
            <div className="tn-head-name">
              <h1>{brief ? short : tournament.name}</h1>
              {compact && actions}
            </div>
            {brief && <p className="tn-head-whole">{tournament.name}</p>}
            <div className="tn-head-facts">
              <StatusBadge status={status} tone="banner" />
              <span>
                <StreamIcon name="calendar" size={15} />
                {dayRange(tournament.startsOn, tournament.endsOn)}
              </span>
              {plan.entrants.length > 0 && (
                <span>
                  <StreamIcon name="users" size={15} />
                  {text(
                    `${plan.entrants.length} đội`,
                    `${plan.entrants.length} ${plan.entrants.length === 1 ? "team" : "teams"}`,
                  )}
                </span>
              )}
              {tournament.region && (
                <span>
                  <RegionMark code={tournament.region} />
                  {competitionRegionName(tournament.region, languageTag)}
                </span>
              )}
              {tier && (
                <span>
                  <TierEmblem tier={tournament.tier} size={20} label={tier} />
                  <span aria-hidden="true">{tier}</span>
                </span>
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
