import { cn } from "@aov/ui/lib/utils"
import "./info-pip.css"

/**
 * The small round "i" that says pointing at or pressing what holds it tells more, drawn the same wherever it stands: on
 * the corner of a mark, after a heading, at the end of a short form. It takes the colour of the words around it unless
 * the place sets --info-pip-plate, --info-pip-ring and --info-pip-ink; `size` is in pixels, else the place sizes it.
 */
export function InfoPip({ className, size }: { className?: string; size?: number }) {
  return (
    <svg viewBox="0 0 10 10" className={cn("aov-info-pip", className)} width={size} height={size} aria-hidden="true">
      <circle cx="5" cy="5" r="4.6" className="aov-info-pip-plate" />
      <circle cx="5" cy="2.9" r="0.85" className="aov-info-pip-ink" />
      <rect x="4.25" y="4.2" width="1.5" height="3.6" rx="0.6" className="aov-info-pip-ink" />
    </svg>
  )
}
