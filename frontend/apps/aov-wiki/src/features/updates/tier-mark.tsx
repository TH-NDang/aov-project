import { WikiTip } from "../../components/wiki-tip"
import { romanTier } from "../../lib/tier-names"
import { useTierName } from "./use-tier-name"
import "./tier-mark.css"

/** The numeral of a tier in the margin of its entries, its full name on hover; nothing of a tier that is not known. */
export function TierMark({ tier }: { tier: number }) {
  const nameOf = useTierName()
  return (
    <WikiTip title={nameOf(tier)} disabled={!tier}>
      <span className="wiki-patch-tier-mark" aria-hidden="true">
        <span>{tier > 0 && romanTier(tier)}</span>
      </span>
    </WikiTip>
  )
}
