import type { ReactNode } from "react"
import { Link } from "react-router"
import { useQuery } from "@tanstack/react-query"
import { MetaFacts } from "@aov/ui/components/meta-facts"
import { RankBadge } from "@aov/ui/components/rank-badge"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { dayRange } from "../../../components/community-ui"
import { ReferenceText } from "../../../components/reference-text"
import { StreamIcon } from "../../../components/stream-icon"
import { StreamImage } from "../../../components/stream-image"
import { useStreamLocale } from "../../../components/stream-locale"
import { Tip } from "../../../components/stream-tip"
import { TeamName } from "../../../components/team-name"
import { referenceNamesQuery, referencePreviewQuery } from "../../../lib/reference-api"
import { circuitShortName } from "../../../lib/season-name"
import { medalsOf, teamReference, type CareerStep, type CareerStint, type CareerTeam } from "../model/career-model"
import { MedalCounts } from "./honour-tally"
import { SourceLink } from "./source-link"
import "./career-path.css"

/**
 * A career's team as it is drawn: the logo and the short name a published competition gives it, or else those of the
 * team of that name, and where the name leads.
 */
export function useCareerTeam(team: CareerTeam | null) {
  const names = useQuery({ ...referenceNamesQuery, enabled: !!team })
  const known = team ? teamReference(names.data?.items ?? [], team) : undefined
  const preview = useQuery({ ...referencePreviewQuery("TEAM", known?.id ?? ""), enabled: !!known && !team?.content })
  if (!team) return null
  const { logoUrl, logoDarkUrl, shortName } = team.content ?? preview.data ?? {}
  const path = team.pageId ? `/pages/${team.pageId}` : known?.path
  return {
    name: team.content?.name ?? team.name,
    shortName: shortName ?? known?.shortName,
    logoUrl,
    logoDarkUrl,
    to: path ?? (team.teamId ? `/teams/${team.teamId}` : null),
  }
}

/** A career's team by its logo and name, in the head of the page. */
export function CareerTeamLink({ team }: { team: NonNullable<ReturnType<typeof useCareerTeam>> }) {
  return (
    <Opens to={team.to}>
      <StreamImage src={team.logoUrl} darkSrc={team.logoDarkUrl} logo name={team.shortName || team.name} />
      <TeamName team={team} />
    </Opens>
  )
}

/** The years of a run: one year, or the first and the last. */
const yearsOf = ({ from, to }: CareerStint) => (from && to && from !== to ? `${from} – ${to}` : (to ?? from))

/** Teams of a career the overview shows before "See all". */
const TEAMS = { compact: 4, wide: 7 }

/**
 * The teams of a career in one line of logos, the latest first, each with its years and the medals won with it; on a
 * phone the line runs down. Each opens its team.
 */
export function CareerTeams({ stints }: { stints: CareerStint[] }) {
  const compact = usePageLayout() === "compact"
  const names = useQuery(referenceNamesQuery).data?.items ?? []
  const shown = stints.slice(0, compact ? TEAMS.compact : TEAMS.wide)
  const short = shown.map(({ team }) => team && (team.content?.shortName ?? teamReference(names, team)?.shortName))
  return (
    <ol className="pf-journey">
      {shown.map((stint, at) => (
        // A club's two teams may share a short name, which then tells neither apart.
        <JourneyTeam key={stint.key} stint={stint} whole={short.some((name, i) => i !== at && name === short[at])} />
      ))}
    </ol>
  )
}

function JourneyTeam({ stint, whole }: { stint: CareerStint; whole: boolean }) {
  const team = useCareerTeam(stint.team)
  if (!team) return null
  return (
    <li>
      <StreamImage src={team.logoUrl} darkSrc={team.logoDarkUrl} logo name={team.shortName || team.name} />
      <span className="pf-journey-words">
        <strong>
          <Opens to={team.to}>
            <TeamName team={team} whole={whole} />
          </Opens>
        </strong>
        <span>{yearsOf(stint)}</span>
      </span>
      <MedalCounts medals={medalsOf(stint.steps)} />
    </li>
  )
}

/** Words that open a page where there is one. */
const Opens = ({ to, children }: { to: string | null | undefined; children: ReactNode }) =>
  to ? <Link to={to}>{children}</Link> : <>{children}</>

/**
 * A whole career down one line: each run with a team under its logo, its competitions hanging from the line with the
 * place taken, the latest first. Steps that name no team hang from the line alone.
 */
export function CareerPath({ stints, about }: { stints: CareerStint[]; about?: string }) {
  return (
    <ol className="pf-runs">
      {stints.map((stint) => (
        <CareerRun key={stint.key} stint={stint} about={about} />
      ))}
    </ol>
  )
}

function CareerRun({ stint, about }: { stint: CareerStint; about?: string }) {
  const { text } = useStreamLocale()
  const team = useCareerTeam(stint.team)
  const { steps } = stint
  // One job for the whole run is said once beside the team; each step says its own only where they differ.
  const roles = [...new Set(steps.flatMap((step) => step.role ?? []))]
  const shared = roles.length === 1 ? roles[0] : null
  return (
    <li className="pf-run">
      {team && (
        <header className="pf-run-head">
          <StreamImage src={team.logoUrl} darkSrc={team.logoDarkUrl} logo name={team.shortName || team.name} />
          <div>
            <h3>
              <Opens to={team.to}>
                <TeamName team={team} whole />
              </Opens>
            </h3>
            <MetaFacts
              facts={[
                { key: "years", icon: <StreamIcon name="calendar" size={13} />, value: yearsOf(stint) },
                {
                  key: "events",
                  icon: <StreamIcon name="trophy" size={13} />,
                  value: text(`${steps.length} giải`, `${steps.length} ${steps.length === 1 ? "event" : "events"}`),
                },
                shared && { key: "role", icon: <StreamIcon name="user" size={13} />, value: shared },
              ]}
            />
          </div>
          <MedalCounts medals={medalsOf(steps)} />
        </header>
      )}
      <ol className="pf-steps">
        {steps.map((step) => (
          <CareerLine key={step.key} step={step} role={shared && team ? null : step.role} about={about} />
        ))}
      </ol>
    </li>
  )
}

/** One competition of a run: the place taken on the line, the days, the competition, and the job where it changes. */
function CareerLine({ step, role, about }: { step: CareerStep; role: string | null; about?: string }) {
  const { text } = useStreamLocale()
  const name = useStepName(step)
  const { place, competitionId, startsOn, endsOn, year } = step
  return (
    <li>
      <span className="pf-step-place">
        {place ? (
          <Tip label={text(`Hạng ${place}`, `Place ${place}`)}>
            <span>
              <span className="sr-only">{text("Hạng", "Place")} </span>
              <RankBadge place={place} size={26} />
            </span>
          </Tip>
        ) : (
          <i aria-hidden="true" />
        )}
      </span>
      <span className="pf-step-words">
        {competitionId ? (
          <Tip label={step.name} cut>
            <Link to={`/competitions/${competitionId}`}>{name}</Link>
          </Tip>
        ) : (
          <span>
            <ReferenceText text={name} about={about ? [about] : undefined} />
            {step.sourceUrl && <SourceLink url={step.sourceUrl} />}
          </span>
        )}
        {role && <small>{role}</small>}
      </span>
      <span className="pf-step-days">{startsOn || endsOn ? dayRange(startsOn, endsOn) : year}</span>
    </li>
  )
}

/** A competition's name as lists give it: whole on a computer, in short on a phone ("AIC 2023"). */
function useStepName({ name, competitionId }: CareerStep) {
  const compact = usePageLayout() === "compact"
  const names = useQuery({ ...referenceNamesQuery, enabled: compact && !!competitionId }).data?.items
  if (!compact || !names) return name
  const circuit = names.find((item) => item.kind === "COMPETITION" && item.id === competitionId)?.circuitId
  return circuitShortName(
    name,
    names.find((item) => item.kind === "CIRCUIT" && item.id === circuit),
  )
}
