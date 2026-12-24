import { Link } from "react-router"
import type { CompetitionView } from "@aov/community-contracts"
import { circuitMarkOf } from "@aov/ui/lib/circuit-marks"
import { RegionMark } from "../../../components/region-mark"
import { useStreamLocale } from "../../../components/stream-locale"
import { StreamCircuitMark } from "../../../components/stream-circuit-mark"
import { Tip } from "../../../components/stream-tip"
import { ThemedLogo } from "../../../components/themed-logo"

/** A circuit by its mark, its short name and its region; the name opens its page. */
export function CircuitName({ view, className }: { view: CompetitionView; className: string }) {
  const { circuit, plan, tournament } = view.content
  const name = circuit?.name || plan.circuit || tournament.name
  const mark = circuitMarkOf(circuit?.code)
  const { eventName } = useStreamLocale()
  const short = eventName(circuit?.shortName || name)
  return (
    <span className={className}>
      <i aria-hidden="true">
        {mark ? (
          <StreamCircuitMark mark={mark} />
        ) : (
          <ThemedLogo src={tournament.logoUrl} darkSrc={tournament.logoDarkUrl} />
        )}
      </i>
      <Tip label={name} cut>
        {circuit?.published ? <Link to={`/pages/${circuit.code}`}>{short}</Link> : <b>{short}</b>}
      </Tip>
      <RegionMark code={tournament.region} size={16} />
    </span>
  )
}
