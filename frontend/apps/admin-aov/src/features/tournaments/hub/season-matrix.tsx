import type { CSSProperties } from "react"
import { useState } from "react"
import { Link } from "react-router"
import type { DocumentView, TournamentContent } from "@aov/community-contracts"
import { HoverCard, HoverCardContent, HoverCardTrigger } from "@aov/ui/components/hover-card"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { circuitMarkOf } from "@aov/ui/lib/circuit-marks"
import { countryReferenceFlag } from "@aov/ui/lib/country-references"
import { CircuitMarkTile } from "@/components/circuit-mark-tile"
import { ToolSheet } from "@/components/tool-sheet"
import { regionName } from "@/features/esports/model/labels"
import { BOARD_PART_LABELS } from "@/features/esports/model/recording-board"
import { tournamentPath } from "@/features/esports/pages/esports-shell"
import { RegistryLogo } from "../components/registry-logo"
import type { TournamentRowActions } from "../components/tournament-row-menu"
import { shareOf, type CoverageMeasure } from "../model/recording-coverage"
import { matrixRows, matrixYears, seasonYear, type CircuitRef, type MatrixRow } from "../model/season-matrix"
import { seasonLabel } from "../model/season-name"
import { SeasonGlance, useGlanceOpen } from "./season-glance"
import type { HubEvent } from "./use-tournament-hub"
import "./season-matrix.css"

type Entry = DocumentView<TournamentContent>

/** From these shares on a season reads as nearly whole, or as begun; under the last it reads as open. */
const WHOLE = 85
const BEGUN = 60
const levelOf = (share: number | null) =>
  share === null ? "none" : share >= WHOLE ? "whole" : share >= BEGUN ? "begun" : "open"

/**
 * Every tournament at once: a line for each circuit, a column for each year, and in it the seasons of that year with how
 * much of their games is recorded. A season opens its tournament, or with a part measured the games that lack it, and
 * tells what it lacks to a pointer resting on it. A phone has no pointer to rest, so there a press tells it.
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
  const rows = matrixRows(entries, circuits)
  const years = matrixYears(entries)
  const opened = entries.find((entry) => entry.id === shown)
  return (
    <div className="smx" style={{ "--years": years.length } as CSSProperties}>
      <div className="smx-head type-meta" aria-hidden="true">
        <span />
        {years.map((year) => (
          <span key={year}>{year ?? "Chưa rõ"}</span>
        ))}
      </div>
      <ul>
        {rows.map((row) => (
          <li key={row.key} className="smx-row">
            <Circuit row={row} />
            <ul className="smx-years">
              {years.map((year, column) => {
                const seasons = row.entries.filter((entry) => seasonYear(entry) === year)
                if (!seasons.length) return null
                return (
                  <li key={year} className="smx-year" style={{ "--column": column + 1 } as CSSProperties}>
                    <span className="smx-of type-meta" aria-hidden="true">
                      {year ?? "Chưa rõ"}
                    </span>
                    {seasons.map((entry) =>
                      compact ? (
                        <button
                          key={entry.id}
                          type="button"
                          onClick={() => setShown(entry.id)}
                          {...cell(about(entry), year, measure)}
                        />
                      ) : (
                        <Season key={entry.id} event={about(entry)} year={year} measure={measure} actions={actions} />
                      ),
                    )}
                  </li>
                )
              })}
            </ul>
          </li>
        ))}
      </ul>
      {opened && (
        <ToolSheet title={opened.content.name} open fitContent onClose={() => setShown(null)}>
          <SeasonGlance event={about(opened)} actions={actions} opens />
        </ToolSheet>
      )}
    </div>
  )
}

function Circuit({ row }: { row: MatrixRow }) {
  const mark = circuitMarkOf(row.circuit?.code)
  const newest = row.entries[0]!.content
  const flag = row.region ? countryReferenceFlag(row.region) : undefined
  return (
    <div className="smx-circuit">
      {mark ? (
        <CircuitMarkTile mark={mark} className="smx-logo" />
      ) : (
        <RegistryLogo url={newest.logoUrl} darkUrl={newest.logoDarkUrl} name={row.name} />
      )}
      <h2 className="type-body" title={row.name}>
        {row.name}
      </h2>
      {flag && <img src={flag} alt={regionName(row.region)} title={regionName(row.region)} />}
    </div>
  )
}

/** What a season reads as, whichever element it is: its name within the circuit and year, and its share. */
function cell({ entry, coverage }: HubEvent, year: number | null, measure: CoverageMeasure) {
  const { name } = entry.content
  const label = seasonLabel(name, year)
  const share = coverage ? shareOf(coverage, measure) : null
  const what = measure === "ALL" ? "đã ghi" : BOARD_PART_LABELS[measure]
  return {
    className: "smx-season type-meta",
    "data-level": levelOf(share),
    "aria-label":
      share !== null ? `${name}, ${what} ${share}%` : coverage && !coverage.games ? `${name}, chưa có ván` : name,
    children: (
      <>
        {label && <span className="smx-label">{label}</span>}
        <span className="smx-share">{share === null ? coverage && "–" : `${share}%`}</span>
      </>
    ),
  }
}

function Season({
  event,
  year,
  measure,
  actions,
}: {
  event: HubEvent
  year: number | null
  measure: CoverageMeasure
  actions?: TournamentRowActions
}) {
  const { open, setOpen, setMenu } = useGlanceOpen()
  const path = tournamentPath(event.entry.id)
  return (
    <HoverCard open={open} onOpenChange={setOpen} openDelay={250} closeDelay={120}>
      <HoverCardTrigger asChild>
        <Link to={measure === "ALL" ? path : `${path}?step=record&show=${measure}`} {...cell(event, year, measure)} />
      </HoverCardTrigger>
      <HoverCardContent className="smx-glance" collisionPadding={12}>
        <p className="type-section-title">{event.entry.content.name}</p>
        <SeasonGlance event={event} actions={actions} onMenu={setMenu} />
      </HoverCardContent>
    </HoverCard>
  )
}
