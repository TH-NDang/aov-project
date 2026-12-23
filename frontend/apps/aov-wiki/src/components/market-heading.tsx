import { marketName } from "@aov/ui/lib/locale-text"
import { MarketFlag } from "../context/wiki-preferences"
import { useWikiContext } from "../context/wiki-context"
import "./market-heading.css"

/**
 * A market over its column: its name, or its flag and code where the columns are narrow, which is every phone and,
 * with `short`, a table that has many of them.
 */
export function MarketHeading({ code, short }: { code: string; short?: boolean }) {
  const { locale } = useWikiContext()
  return (
    <span className="wiki-market-heading" data-short={short || undefined}>
      <span className="wiki-market-name">{marketName(code, locale)}</span>
      <span className="wiki-market-code" aria-hidden="true">
        <MarketFlag code={code} />
        {code}
      </span>
    </span>
  )
}
