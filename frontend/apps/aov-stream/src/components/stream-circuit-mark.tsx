import { CircuitMark } from "@aov/ui/components/circuit-mark"
import type { CircuitMarkId } from "@aov/ui/lib/circuit-marks"

/**
 * A circuit's mark where Stream used to show its logo, in the colours of what it stands on: the text's, and the
 * accent for the second part of a two-colour mark. It fills the tile it is put in.
 */
export function StreamCircuitMark({
  mark,
  title,
  className = "",
}: {
  mark: CircuitMarkId
  title?: string
  className?: string
}) {
  return <CircuitMark mark={mark} size="100%" title={title} className={`stream-circuit-mark ${className}`.trim()} />
}
