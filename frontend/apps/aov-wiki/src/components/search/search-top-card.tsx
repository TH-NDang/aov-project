import type { CSSProperties } from "react"
import { useQuery } from "@tanstack/react-query"
import { Link } from "react-router"
import { useWikiContext, useWikiText } from "../../context/wiki-context"
import { heroSkinsQuery } from "../../lib/skin-api"
import { HeroGlyph } from "../hero-glyph"
import { WikiIcon } from "../wiki-icon"
import { WikiImage } from "../wiki-image"
import { SEARCH_KIND_NAMES, type SearchEntry } from "./search-entries"
import { SearchName, SearchNoteView, SearchPictureView } from "./search-parts"
import "./search-top-card.css"

/**
 * The best answer, when it is close enough to be what the reader meant: its artwork washed across a card, its name large,
 * a hero's roles and lanes or a short text, and the pages next to it (a hero's skins, builds and videos) one press away.
 * The card and each of its links are options of the search's list, so the arrow keys reach them in order.
 */
export function SearchTopCard({
  entry,
  search,
  id,
  linkIds,
  marked,
  replace,
  onHover,
  onPick,
}: {
  entry: SearchEntry
  search: string
  id: string
  /** The option id of each link, in order. */
  linkIds: string[]
  /** The option id the arrow keys stand on. */
  marked: string | undefined
  replace: boolean
  onHover: (id: string) => void
  onPick: (entry: SearchEntry, to?: string) => void
}) {
  const text = useWikiText()
  const art = useTopArt(entry)
  return (
    <div className="wiki-search-top" data-kind={entry.kind}>
      <Link
        id={id}
        role="option"
        aria-selected={marked === id}
        className="wiki-search-top-main"
        to={entry.to}
        state={entry.state}
        replace={replace}
        tabIndex={-1}
        onClick={() => onPick(entry)}
        onMouseEnter={() => onHover(id)}
        style={art ? ({ "--wiki-search-top-wash": `url("${art}")` } as CSSProperties) : undefined}
      >
        {art && <span className="wiki-search-top-wash" aria-hidden="true" />}
        <span className="wiki-search-top-body">
          <span className="wiki-search-top-kind">{text(...SEARCH_KIND_NAMES[entry.kind])}</span>
          <strong className="wiki-search-top-name">
            <SearchName name={entry.name} search={search} />
          </strong>
          {entry.marks?.length ? (
            <span className="wiki-search-top-marks">
              {entry.marks.map((mark) => (
                <span key={mark.glyph + mark.label}>
                  <HeroGlyph name={mark.glyph} />
                  {mark.label}
                </span>
              ))}
            </span>
          ) : entry.text ? (
            <span className="wiki-search-top-text">{entry.text}</span>
          ) : (
            entry.note && <SearchNoteView note={entry.note} />
          )}
        </span>
        {art ? (
          <WikiImage className="wiki-search-top-art" src={art} frameWidth={240} alt="" />
        ) : (
          <span className="wiki-search-top-picture">
            <SearchPictureView picture={entry.picture} size="card" />
          </span>
        )}
      </Link>
      {!!entry.links?.length && (
        <div className="wiki-search-top-links" role="group" aria-label={text("Xem thêm", "More")}>
          {entry.links.map((link, index) => (
            <Link
              key={link.to}
              id={linkIds[index]}
              role="option"
              aria-selected={marked === linkIds[index]}
              to={link.to}
              replace={replace}
              tabIndex={-1}
              onClick={() => onPick(entry, link.to)}
              onMouseEnter={() => onHover(linkIds[index]!)}
            >
              <WikiIcon name={link.icon} size={16} />
              {link.label}
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}

/**
 * The artwork of the best answer. The search index carries a skin's portrait only, so a skin reads its large artwork
 * with its hero's skins (one small read, kept for the hero page too); its portrait stands in when it has none.
 */
function useTopArt(entry: SearchEntry) {
  const { region, locale } = useWikiContext()
  const skin = entry.skin
  const skins = useQuery({ ...heroSkinsQuery({ region, locale }, skin?.hero ?? ""), enabled: !!skin })
  if (!skin) return entry.art
  const art = skins.data?.items.find((item) => item.skinKey === skin.key)?.art?.currentVersion?.url
  return art ?? (skins.isPending ? undefined : entry.art)
}
