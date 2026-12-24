import { Link } from "react-router"
import type { CompetitionView } from "@aov/community-contracts"
import { circuitMarkOf } from "@aov/ui/lib/circuit-marks"
import { RegionMark } from "../../../components/region-mark"
import { useStreamLocale } from "../../../components/stream-locale"
import { StreamCircuitMark } from "../../../components/stream-circuit-mark"
import { Tip } from "../../../components/stream-tip"
import { ThemedLogo } from "../../../components/themed-logo"

/** A circuit by its mark, its short name and its region, none for one that has no region of its own. */
export function CircuitName({
  view,
  className,
  region = view.content.tournament.region,
}: {
  view: CompetitionView
  className: string
  region?: string | null
}) {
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
      {region && <RegionMark code={region} size={16} />}
    </span>
  )
}
