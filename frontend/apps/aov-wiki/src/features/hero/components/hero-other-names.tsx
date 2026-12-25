import { marketName } from "@aov/ui/lib/locale-text"
import { MarketFlag } from "../../../context/wiki-preferences"
import { useWikiContext, wikiText } from "../../../context/wiki-context"
import type { OtherHeroNames } from "../../../lib/hero-names"
import "./hero-other-names.css"

/** What else the hero is called: a former or short name, then the names of other markets, each after its flag. */
export function HeroOtherNames({ names }: { names: OtherHeroNames }) {
  const { locale } = useWikiContext()
  return (
    <p className="wiki-hero-other-names">
      {names.known.length > 0 && (
        <span>
          {wikiText(locale, "Còn gọi là", "Also called")} {names.known.join(", ")}
        </span>
      )}
      {names.elsewhere.map((other) => (
        <span key={other.locale}>
          <MarketFlag code={other.market} />
          <span className="sr-only">{marketName(other.market, locale)}: </span>
          <span lang={other.locale}>{other.name}</span>
        </span>
      ))}
    </p>
  )
}
