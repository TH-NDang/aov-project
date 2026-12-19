import { useWikiContext, wikiText } from "../context/wiki-context"
import "./hero-switch-order.css"

/**
 * The two orders of a hero list that offers a ranked one beside the names, such as the heroes with most skins first.
 * A row at the head of the list that scrolls away with it, so the search and the filters above keep their room.
 */
export function HeroSwitchOrder({
  label,
  ranked,
  onChange,
}: {
  /** The words of the ranked order. */
  label: string
  ranked: boolean
  onChange: (ranked: boolean) => void
}) {
  const { locale } = useWikiContext()
  const title = wikiText(locale, "Xếp theo", "Order by")
  return (
    <div className="wiki-hero-order" role="group" aria-label={title}>
      <span className="wiki-hero-order-label" aria-hidden="true">
        {title}
      </span>
      <button type="button" className="wiki-hero-order-choice" aria-pressed={!ranked} onClick={() => onChange(false)}>
        {wikiText(locale, "Tên A–Z", "Name A–Z")}
      </button>
      <button type="button" className="wiki-hero-order-choice" aria-pressed={ranked} onClick={() => onChange(true)}>
        {label}
      </button>
    </div>
  )
}
