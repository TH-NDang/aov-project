import { useWikiText } from "../../context/wiki-context"
import { romanTier } from "../../lib/tier-names"

/** How a tier of the armory is called: its numeral after the word, or "Other" for one that is not known. */
export function useTierName() {
  const text = useWikiText()
  return (tier: number) => (tier > 0 ? `${text("Cấp", "Tier")} ${romanTier(tier)}` : text("Khác", "Other"))
}
