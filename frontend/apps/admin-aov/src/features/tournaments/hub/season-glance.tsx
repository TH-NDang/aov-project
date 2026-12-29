import { useState } from "react"
import { Link } from "react-router"
import { Check, Trophy } from "lucide-react"
import { Button } from "@aov/ui/components/button"
import { MetaFacts } from "@aov/ui/components/meta-facts"
import { STATUS_LABELS, eventDays } from "@/features/esports/model/labels"
import { BOARD_PART_LABELS } from "@/features/esports/model/recording-board"
import { tournamentPath } from "@/features/esports/pages/esports-shell"
import { DIVISION_WORDS } from "../components/tournament-metadata"
import { TournamentRowMenu, type TournamentRowActions } from "../components/tournament-row-menu"
import { COVERED_PARTS } from "../model/recording-coverage"
import { championName, isAhead } from "../model/tournament-status"
import type { HubEvent } from "./use-tournament-hub"
import "./season-glance.css"

/** Where the card leads besides the tournament itself, by the step of its page. */
const PLAYED = [["schedule", "Lịch"]] as const
const PREPARED = [
  ["teams", "Đội"],
  ["format", "Thể thức"],
] as const

/**
 * One tournament in short: how it stands, how much of each part of its games is recorded, and the way on. A part opens
 * the games that lack it.
 */
export function SeasonGlance({
  event,
  actions,
  opens,
  onMenu,
}: {
  event: HubEvent
  actions?: TournamentRowActions
  /** With a button that opens the tournament, where a press on the season has not already done so. */
  opens?: boolean
  /** Told while the menu is open: it lies outside whatever holds the glance, which must stay for as long. */
  onMenu?: (open: boolean) => void
}) {
  const { entry, coverage, published, checked, parts } = event
  const { content } = entry
  const path = tournamentPath(entry.id)
  const champion = content.status === "FINISHED" ? championName(content) : null
  const measured = coverage ? COVERED_PARTS.filter((part) => coverage.shares[part] !== null) : []
  const unplayed = isAhead(content.status) && !event.matches
  const lacks = !!coverage && (coverage.missing > 0 || measured.some((part) => coverage.shares[part] !== 100))
  return (
    <div className="sgl">
      <div className="sgl-facts">
        <MetaFacts
          className="type-body"
          facts={[
            { value: STATUS_LABELS[content.status ?? "UNKNOWN"] },
            { value: eventDays(content) },
            content.division && { value: `Giải ${DIVISION_WORDS[content.division]}` },
            published === false && { value: "Chưa công khai", tone: "warn" },
          ]}
        />
        <MetaFacts
          className="type-body"
          facts={[
            champion && { label: "Nhà vô địch", value: champion, icon: <Trophy /> },
            !!coverage?.games && { value: `${coverage.games} ván` },
            !!coverage?.missing && { value: `Thiếu ${coverage.missing} ván`, tone: "warn" },
            !!parts.length && { value: `${parts.length} phần` },
            !!checked && { value: `Kiểm chứng ${checked} phần`, tone: "good" },
          ]}
        />
      </div>
      {measured.length > 0 && (
        <ul className="sgl-parts" aria-label="Phần đã ghi">
          {measured.map((part) => (
            <li key={part}>
              <Link to={`${path}?step=record&show=${part}`} className="type-body">
                <span>{BOARD_PART_LABELS[part]}</span>
                {coverage!.shares[part] === 100 ? (
                  <Check role="img" aria-label="Đủ" />
                ) : (
                  <span className="sgl-share">{coverage!.shares[part]}%</span>
                )}
              </Link>
            </li>
          ))}
        </ul>
      )}
      {!!coverage?.changed && (
        <Link to={`${path}?step=record&show=CHANGED`} className="type-body sgl-changed">
          {coverage.changed} ván chờ xuất bản lại
        </Link>
      )}
      <div className="sgl-do">
        {opens && (
          <Button asChild>
            <Link to={path}>Mở giải</Link>
          </Button>
        )}
        {lacks && (
          <Button asChild variant="outline">
            <Link to={`${path}?step=record&show=MISSING`}>Ghi phần thiếu</Link>
          </Button>
        )}
        {(unplayed ? PREPARED : PLAYED).map(([step, name]) => (
          <Button key={step} asChild variant="outline">
            <Link to={`${path}?step=${step}`}>{name}</Link>
          </Button>
        ))}
        {actions && <TournamentRowMenu entry={entry} actions={actions} onOpenChange={onMenu} />}
      </div>
    </div>
  )
}

/** Keeps what holds a glance open while the glance's own menu is. */
export function useGlanceOpen() {
  const [open, setOpen] = useState(false)
  const [menu, setMenu] = useState(false)
  return { open: open || menu, setOpen, setMenu }
}
