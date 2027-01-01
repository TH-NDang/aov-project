import type { CSSProperties, ReactNode } from "react"
import { useState } from "react"
import { Link } from "react-router"
import type { DocumentView, TournamentContent } from "@aov/community-contracts"
import { HoverCard, HoverCardContent, HoverCardTrigger } from "@aov/ui/components/hover-card"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { eventMarkOf } from "@aov/ui/lib/circuit-marks"
import { countryReferenceFlag } from "@aov/ui/lib/country-references"
import { CircuitMarkTile } from "@/components/circuit-mark-tile"
import { ToolSheet } from "@/components/tool-sheet"
import { eventDays, regionName } from "@/features/esports/model/labels"
import { BOARD_PART_LABELS } from "@/features/esports/model/recording-board"
import { tournamentPath } from "@/features/esports/pages/esports-shell"
import { RegistryLogo } from "../components/registry-logo"
import type { TournamentRowActions } from "../components/tournament-row-menu"
import { shortStart } from "../model/coming-months"
import { shareOf, type CoverageMeasure } from "../model/recording-coverage"
import {
  matrixGroups,
  matrixRows,
  matrixYears,
  seasonsOf,
  type CircuitRef,
  type MatrixRow,
} from "../model/season-matrix"
import { seasonLabel } from "../model/season-name"
import { shortPartLabel } from "../model/tournament-parts"
import { isAhead, statusConflict } from "../model/tournament-status"
import { SeasonGlance, useGlanceOpen } from "./season-glance"
import type { HubEvent } from "./use-tournament-hub"
import "./season-matrix.css"

type Entry = DocumentView<TournamentContent>

/** From these shares on a season reads as nearly whole, or as begun; under the last it reads as open. */
const WHOLE = 85
const BEGUN = 60
const levelOf = (share: number | null) =>
  share === null ? "none" : share >= WHOLE ? "whole" : share >= BEGUN ? "begun" : "open"

/** The parts of a main event that stand under it. With more, one less stands there and a button brings the others. */
const PARTS = 3

/** The main event beside its parts. A narrow column hides the first word. */
const MAIN_LABEL = (
  <>
    <span className="smx-lead">Giải </span>chính
  </>
)

/**
 * Every tournament at once: a line for each circuit, those of a region together, a column for each year, and in it the
 * seasons of that year with how much of their games is recorded, or when they begin while they are still to come. A main event and its parts, such as its wildcard, stand together in one block, each
 * with its own share. A season opens its tournament, or with a part measured the games that lack it, and tells what it
 * lacks to a pointer resting on it. A phone has no pointer to rest, so there a press tells it.
 */
export function SeasonMatrix({
  entries,
  circuits,
  measure,
  about,
  actions,
}: {
  entries: readonly Entry[]
  circuits: ReadonlyMap<string, CircuitRef>
  measure: CoverageMeasure
  about: (entry: Entry) => HubEvent
  actions?: TournamentRowActions
}) {
  const compact = usePageLayout() === "compact"
  const [shown, setShown] = useState<string | null>(null)
  const groups = matrixGroups(matrixRows(entries, circuits))
  const years = matrixYears(entries)
  const opened = shown
    ? entries
        .map(about)
        .flatMap((event) => [event, ...event.parts])
        .find((event) => event.entry.id === shown)
    : undefined
  const season = (event: HubEvent, label: ReactNode) =>
    compact ? (
      <button
        key={event.entry.id}
        type="button"
        onClick={() => setShown(event.entry.id)}
        {...cell(event, label, measure)}
      />
    ) : (
      <Season key={event.entry.id} event={event} label={label} measure={measure} actions={actions} />
    )
  return (
    <div className="smx" style={{ "--years": years.length } as CSSProperties}>
      <div className="smx-head type-meta" aria-hidden="true">
        <span />
        {years.map((year) => (
          <span key={year}>{year ?? "Chưa rõ"}</span>
        ))}
      </div>
      {groups.map(({ region, rows }) => (
        <section key={region}>
          <RegionHead region={region} />
          <ul>
            {rows.map((row) => (
              <li key={row.key} className="smx-row">
                <Circuit row={row} />
                <ul className="smx-years">
                  {years.map((year, column) => {
                    const seasons = seasonsOf(row, year)
                    if (!seasons.length) return null
                    return (
                      <li key={year} className="smx-year" style={{ "--column": column + 1 } as CSSProperties}>
                        <span className="smx-of type-meta" aria-hidden="true">
                          {year ?? "Chưa rõ"}
                        </span>
                        <div className="smx-seasons">
                          {seasons.map((entry) => {
                            const event = about(entry)
                            const label = seasonLabel(entry.content.name, year)
                            return event.parts.length ? (
                              <EventBlock key={entry.id} event={event} label={label || MAIN_LABEL} season={season} />
                            ) : (
                              season(event, label)
                            )
                          })}
                        </div>
                      </li>
                    )
                  })}
                </ul>
              </li>
            ))}
          </ul>
        </section>
      ))}
      {opened && (
        <ToolSheet title={opened.entry.content.name} open fitContent onClose={() => setShown(null)}>
          <SeasonGlance event={opened} actions={actions} opens />
        </ToolSheet>
      )}
    </div>
  )
}

/**
 * A main event with its parts under it in playing order. Those with games come first, since a show match has no share
 * to tell.
 */
function EventBlock({
  event,
  label,
  season,
}: {
  event: HubEvent
  label: ReactNode
  season: (event: HubEvent, label: ReactNode) => ReactNode
}) {
  const [every, setEvery] = useState(false)
  const { name } = event.entry.content
  const measured = (part: HubEvent) => part.coverage?.whole != null
  const parts = [...event.parts.filter(measured), ...event.parts.filter((part) => !measured(part))]
  const folds = parts.length > PARTS
  const shown = folds && !every ? parts.slice(0, PARTS - 1) : parts
  return (
    <div className="smx-event" role="group" aria-label={`${name} và các phần`}>
      {season(event, label)}
      {shown.map((part) => season(part, shortPartLabel(part.entry.content.name, name)))}
      {folds && (
        <button type="button" className="smx-more type-meta" aria-expanded={every} onClick={() => setEvery(!every)}>
          {every ? "Thu gọn" : `+${parts.length - shown.length} phần`}
        </button>
      )}
    </div>
  )
}

function RegionHead({ region }: { region: string | null }) {
  const flag = region ? countryReferenceFlag(region) : undefined
  return (
    <h2 className="smx-region type-label">
      {flag && <img src={flag} alt="" />}
      {region ? regionName(region) : "Quốc tế"}
    </h2>
  )
}

function Circuit({ row }: { row: MatrixRow }) {
  const newest = row.entries[0]!.content
  const mark = eventMarkOf(row.circuit?.code, newest.code)
  return (
    <div className="smx-circuit">
      {mark ? (
        <CircuitMarkTile mark={mark} className="smx-logo" />
      ) : (
        <RegistryLogo url={newest.logoUrl} darkUrl={newest.logoDarkUrl} name={row.name} />
      )}
      <h3 className="type-body" title={row.name}>
        {row.name}
      </h3>
    </div>
  )
}

/** What a season reads as, whichever element it is: its label where it stands, and its share or when it begins. */
function cell({ entry, coverage }: HubEvent, label: ReactNode, measure: CoverageMeasure) {
  const { name, status } = entry.content
  const share = coverage ? shareOf(coverage, measure) : null
  const ahead = share === null && isAhead(status) && !statusConflict(entry.content)
  const start = ahead ? shortStart(entry.content) : null
  const what = measure === "ALL" ? "đã ghi" : BOARD_PART_LABELS[measure]
  return {
    className: "smx-season type-meta",
    "data-level": start ? "ahead" : levelOf(share),
    "aria-label": start
      ? `${name}, ${eventDays(entry.content)}`
      : share !== null
        ? `${name}, ${what} ${share}%`
        : coverage && !coverage.games
          ? `${name}, chưa có ván`
          : name,
    children: (
      <>
        {label && <span className="smx-label">{label}</span>}
        <span className="smx-share">{start ?? (share === null ? coverage && "–" : `${share}%`)}</span>
      </>
    ),
  }
}

function Season({
  event,
  label,
  measure,
  actions,
}: {
  event: HubEvent
  label: ReactNode
  measure: CoverageMeasure
  actions?: TournamentRowActions
}) {
  const { open, setOpen, setMenu } = useGlanceOpen()
  const path = tournamentPath(event.entry.id)
  return (
    <HoverCard open={open} onOpenChange={setOpen} openDelay={250} closeDelay={120}>
      <HoverCardTrigger asChild>
        <Link to={measure === "ALL" ? path : `${path}?step=record&show=${measure}`} {...cell(event, label, measure)} />
      </HoverCardTrigger>
      <HoverCardContent className="smx-glance" collisionPadding={12}>
        <p className="type-section-title">{event.entry.content.name}</p>
        <SeasonGlance event={event} actions={actions} onMenu={setMenu} />
      </HoverCardContent>
    </HoverCard>
  )
}
