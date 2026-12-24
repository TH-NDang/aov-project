import { Link } from "react-router"
import type { CompetitionView } from "@aov/community-contracts"
import { MetaFacts } from "@aov/ui/components/meta-facts"
import { TierEmblem } from "@aov/ui/components/tier-emblem"
import { CompetitionClock, CompetitionLogo, StatusBadge } from "../../../components/competition-card"
import { Crest } from "../../../components/crest"
import { RegionMark } from "../../../components/region-mark"
import { StreamIcon } from "../../../components/stream-icon"
import { useStreamLocale } from "../../../components/stream-locale"
import { competitionChampion } from "../../../lib/champion-model"
import { codeName, competitionStatus, TIER_NAMES } from "../../../lib/competition-model"
import { dayMonth } from "../../../lib/match-time"
import { topTier, type SeasonLane, type SeasonPart } from "../../../lib/season-map"
import { seasonName, seasonOfYear, shortCompetitionName } from "../../../lib/season-name"
import { Tip } from "../../../components/stream-tip"
import "./season-cards.css"

/**
 * A year of seasons on a phone: a card for each circuit, its name and marks on top with its own page one press away,
 * then its seasons, newest first. A season is one line: its champion's crest (or its logo until it has one), its name,
 * and under it who won, where it stands and its days. The parts of a season (wildcards, qualifiers, show matches)
 * hang under its name as small links, so they read as belonging to it.
 */
export function SeasonCards({ lanes, year }: { lanes: SeasonLane[]; year: number }) {
  return (
    <ol className="tn-sc-list">
      {lanes.map((lane) => (
        <CircuitCard key={lane.key} lane={lane} year={year} />
      ))}
    </ol>
  )
}

function CircuitCard({ lane, year }: { lane: SeasonLane; year: number }) {
  const { text, eventName } = useStreamLocale()
  const { views, other, bars, undated } = lane
  const { circuit, plan, tournament } = views[0]!.content
  const name = other ? text("Các giải khác", "Other tournaments") : circuit?.name || plan.circuit || tournament.name
  const drawn = views.map((view) => view.content.tournament).find((item) => item.logoUrl || item.logoDarkUrl)
  const regions = [...new Set(views.map((view) => view.content.tournament.region).filter((code) => !!code))]
  const top = topTier(views)
  const tier = codeName(TIER_NAMES, top, text)
  const within = other ? null : name
  return (
    <li className="tn-sc">
      <div className="tn-sc-head">
        {!other && <CompetitionLogo name={name} url={drawn?.logoUrl} darkUrl={drawn?.logoDarkUrl} circuit={circuit} />}
        <div>
          <h2>{eventName(name)}</h2>
          {!other && (
            <p>
              {tier && <TierEmblem tier={top} size={16} label={tier} />}
              {regions.length > 3 ? (
                <RegionMark code="GLOBAL" size={14} />
              ) : (
                regions.map((code) => <RegionMark key={code} code={code} size={14} />)
              )}
              {circuit?.shortName && <span>{eventName(circuit.shortName)}</span>}
            </p>
          )}
        </div>
        {!other && circuit?.published && (
          <Link className="tn-sc-page" to={`/pages/${circuit.code}`}>
            {text("Trang giải", "Circuit page")}
          </Link>
        )}
      </div>
      <ol className="tn-sc-seasons">
        {[...bars].reverse().map((bar) => (
          <SeasonLine key={bar.view.id} view={bar.view} parts={bar.parts} within={within} year={year} />
        ))}
        {undated.map((view) => (
          <SeasonLine key={view.id} view={view} parts={[]} within={within} year={year} />
        ))}
      </ol>
    </li>
  )
}

function SeasonLine({
  view,
  parts,
  within,
  year,
}: {
  view: CompetitionView
  parts: SeasonPart[]
  within: string | null
  year: number
}) {
  const { text, languageTag, eventName } = useStreamLocale()
  const { tournament } = view.content
  const status = competitionStatus(view.content)
  const won = status === "FINISHED" ? competitionChampion(view) : null
  const season = seasonName(tournament.name, within)
  const days = [...new Set([tournament.startsOn, tournament.endsOn].filter((day) => !!day))]
    .map((day) => dayMonth(day!, languageTag))
    .join(" – ")
  return (
    <li className="tn-sc-season">
      <Tip label={tournament.name} cut>
        <Link className="tn-sc-line" to={`/competitions/${view.id}`}>
          {won ? (
            <Crest team={won.winner} />
          ) : (
            <CompetitionLogo
              name={tournament.name}
              url={tournament.logoUrl}
              darkUrl={tournament.logoDarkUrl}
              circuit={view.content.circuit}
            />
          )}
          <span className="tn-sc-text">
            <strong>
              {eventName(
                seasonOfYear(season, year) || (view.content.circuit?.shortName ? shortCompetitionName(view) : season),
              )}
            </strong>
            <MetaFacts
              oneLine
              facts={[
                won && {
                  key: "won",
                  icon: <StreamIcon name="trophy" size={13} />,
                  label: text("Vô địch", "Champion"),
                  value: won.winner.shortName || won.winner.name,
                  title: won.winner.name,
                },
                status === "ONGOING" && { key: "state", value: <StatusBadge status={status} size="small" /> },
                status && status !== "FINISHED" && { key: "clock", value: <CompetitionClock entry={view} /> },
                status !== "ONGOING" &&
                  days && { key: "days", icon: <StreamIcon name="calendar" size={13} />, value: days },
              ]}
            />
          </span>
        </Link>
      </Tip>
      {parts.length > 0 && (
        <ul className="tn-sc-parts" aria-label={text("Các phần của mùa giải", "Parts of the season")}>
          {parts.map((part) => (
            <li key={part.view.id}>
              <Tip label={part.view.content.tournament.name} cut>
                <Link to={`/competitions/${part.view.id}`}>{eventName(part.name)}</Link>
              </Tip>
            </li>
          ))}
        </ul>
      )}
    </li>
  )
}
