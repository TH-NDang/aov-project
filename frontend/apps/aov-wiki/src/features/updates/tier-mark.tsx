import { WikiTip } from "../../components/wiki-tip"
import { useWikiText } from "../../context/wiki-context"
import { romanTier } from "../../lib/tier-names"
import "./tier-mark.css"

/** The numeral of a tier in the margin of its entries; its full name on hover and for screen readers. */
export function TierMark({ tier }: { tier: number }) {
  const text = useWikiText()
  const name = `${text("Cấp", "Tier")} ${romanTier(tier)}`
  return (
    <WikiTip title={name}>
      <span className="wiki-patch-tier-mark">
        <span aria-hidden="true">{romanTier(tier)}</span>
        <span className="sr-only">{name}</span>
      </span>
    </WikiTip>
  )
}
