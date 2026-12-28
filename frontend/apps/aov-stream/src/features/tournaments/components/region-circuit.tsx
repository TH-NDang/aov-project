import { useRef, useState, type MouseEvent } from "react"
import { Link } from "react-router"
import type { CompetitionView, ReferenceName } from "@aov/community-contracts"
import { HoverCard, HoverCardContent, HoverCardTrigger } from "@aov/ui/components/hover-card"
import { circuitMarkOf } from "@aov/ui/lib/circuit-marks"
import { ReferenceCard } from "../../../components/reference-card"
import { StreamCircuitMark } from "../../../components/stream-circuit-mark"
import { useStreamLocale } from "../../../components/stream-locale"
import { pageCodeOfPath } from "../../../lib/reference-model"
import { CircuitSeasons } from "./circuit-seasons"
import "../../../components/reference-link.css"
import "./region-circuit.css"

/**
 * The name of a region of entrants that a circuit stands for, such as AOG: its mark and short name, which open the
 * circuit's page. Pointing at it shows what the short name stands for and the circuit's seasons; a finger opens
 * that card with the first tap and the page with the next one.
 */
export function RegionCircuit({
  view,
  circuit,
  label,
  small = false,
}: {
  view: CompetitionView
  circuit: ReferenceName
  label: string
  /** Set in a line of small words, such as the head's line naming the circuit of the season. */
  small?: boolean
}) {
  const { text } = useStreamLocale()
  const [open, setOpen] = useState(false)
  const pointer = useRef("")
  // Whether the card showed when the finger came down; it may open between that and the click.
  const shown = useRef(false)
  const mark = circuitMarkOf(pageCodeOfPath(circuit.path))
  const tapped = (event: MouseEvent) => {
    if (pointer.current !== "touch" || shown.current) return
    event.preventDefault()
    setOpen(true)
  }
  return (
    <HoverCard open={open} onOpenChange={setOpen} openDelay={240} closeDelay={120}>
      <HoverCardTrigger asChild>
        <Link
          className="tn-region-link"
          data-size={small ? "small" : undefined}
          to={circuit.path}
          onPointerDown={(event) => {
            pointer.current = event.pointerType
            shown.current = open
          }}
          onClick={tapped}
        >
          {mark && (
            <span className="tn-region-mark" aria-hidden="true">
              <StreamCircuitMark mark={mark} />
            </span>
          )}
          {label}
          {!label.includes(circuit.name) && <span className="sr-only"> ({circuit.name})</span>}
        </Link>
      </HoverCardTrigger>
      <HoverCardContent align="start" sideOffset={8} collisionPadding={12} className="hub-ref-popup tn-region-card">
        <ReferenceCard
          entity={{ id: circuit.id, kind: "circuit", translations: [] }}
          label={circuit.name}
          to={circuit.path}
          plain
        />
        <CircuitSeasons view={view} circuit={circuit} />
        <Link className="tn-region-page" to={circuit.path}>
          {text("Mở trang hệ thống giải", "Open the circuit's page")}
        </Link>
      </HoverCardContent>
    </HoverCard>
  )
}
