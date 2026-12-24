import { marketName } from "@aov/ui/lib/locale-text"
import { useWikiContext, useWikiText } from "../context/wiki-context"
import { ViewSwitch } from "./view-switch"

/** The markets something is recorded for, one of them in force; a single market leaves nothing to switch. */
export function MarketSwitch({
  markets,
  market,
  onChange,
}: {
  markets: readonly string[]
  market: string
  onChange: (market: string) => void
}) {
  const { locale } = useWikiContext()
  const text = useWikiText()
  if (markets.length < 2) return null
  return (
    <ViewSwitch
      label={text("Khu vực", "Region")}
      options={markets.map((code) => ({ value: code, label: marketName(code, locale) }))}
      value={market}
      onChange={onChange}
    />
  )
}
