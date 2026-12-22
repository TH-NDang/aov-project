import { Link } from "react-router"
import { SlideRow } from "../../components/slide-row"
import { WikiIcon } from "../../components/wiki-icon"
import { useWikiContext, wikiText } from "../../context/wiki-context"
import { modeMetaFacts } from "@aov/ui/lib/game-mode"
import { GUIDE_TABS } from "./auto-chess-model"
import { GUIDE_TAB_ICONS } from "./guide-tab-icons"
import type { ModeCard } from "./mode-api"
import { ModeMeta } from "./mode-cards"
import { ModeArt } from "./mode-ui"
import "./mode-lead.css"

/**
 * A mode with a guide, first on the list as a card across the whole page: its art, its name, and a link to each part of
 * the guide, so a reader reaches the units or the lineups without opening the mode first. The name's link covers the
 * card; the links of the parts stand over it.
 */
export function ModeLead({ mode }: { mode: ModeCard }) {
  const { href, locale } = useWikiContext()
  const meta = modeMetaFacts(mode, locale).length > 0
  const page = `/modes/${encodeURIComponent(mode.code)}`
  return (
    <article className="wiki-mode-lead">
      <ModeArt className="wiki-mode-lead-art" image={mode.art} name={mode.name} inCard eager />
      <div className="wiki-mode-lead-text">
        <h2>
          <Link to={href(page)}>{mode.name}</Link>
        </h2>
        {meta && (
          <p>
            <ModeMeta mode={mode} />
          </p>
        )}
      </div>
      <SlideRow
        as="ul"
        className="wiki-mode-lead-parts"
        row={{
          className: "wiki-mode-lead-row",
          "aria-label": wikiText(locale, `Cẩm nang ${mode.name}`, `${mode.name} guide`),
        }}
      >
        {GUIDE_TABS.filter((part) => part.key !== "overview").map((part) => (
          <li key={part.key}>
            <Link className="wiki-mode-lead-part" to={href(`${page}/${part.key}`)}>
              <WikiIcon name={GUIDE_TAB_ICONS[part.key]} size={18} />
              {wikiText(locale, part.label, part.english)}
            </Link>
          </li>
        ))}
      </SlideRow>
    </article>
  )
}
