import type { CapacityLevel } from "@/features/files/files-api"
import { formatShare, LEVEL_COLORS } from "@/features/files/files-format"
import "./meter.css"

/** How much of a limit is used, in the color of its state. */
export function Meter({ share, level, label }: { share: number; level: CapacityLevel; label: string }) {
  const { fill, track } = LEVEL_COLORS[level]
  return (
    <span
      role="meter"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.min(100, Math.round(share * 100))}
      aria-valuetext={formatShare(share)}
      className="mtr"
      style={{ background: track }}
    >
      <span style={{ width: `${Math.min(100, share * 100)}%`, background: fill }} />
    </span>
  )
}
