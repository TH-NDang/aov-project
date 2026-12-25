import type { CompetitionSnapshot } from "@aov/community-contracts"
import { circuitMarkOf } from "@aov/ui/lib/circuit-marks"
import { StreamCircuitMark } from "./stream-circuit-mark"
import { ThemedLogo } from "./themed-logo"

/**
 * A competition's picture beside its name, without a plate: the mark of its circuit where one is drawn, which stands
 * for every season of the circuit, otherwise its logo in the version for the theme. `className` sizes either.
 */
export function CompetitionArt({
  content: { tournament, circuit },
  className,
}: {
  content: Pick<CompetitionSnapshot, "tournament" | "circuit">
  className?: string
}) {
  const mark = circuitMarkOf(circuit?.code)
  if (mark) return <StreamCircuitMark mark={mark} className={className} />
  return <ThemedLogo src={tournament.logoUrl} darkSrc={tournament.logoDarkUrl} drawn={128} className={className} />
}
