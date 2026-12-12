import { useEffect, useMemo, useState, type RefObject } from "react"
import { useQuery } from "@tanstack/react-query"
import { Link } from "react-router"
import { GearFrame, type GearKind } from "@aov/ui/components/gear-frame"
import { referenceTranslation } from "@aov/ui/lib/entity-rich-text"
import { useWikiContext, useWikiText } from "../../context/wiki-context"
import { heroCatalogQuery } from "../../lib/hero-api"
import { libraryHeroes } from "../../lib/hero-forms"
import { readRecentHeroes } from "../../lib/recent-heroes"
import { forgetSearches, readRecentSearches } from "../../lib/recent-searches"
import { useChangedHeroes } from "../../lib/use-changed-heroes"
import { warehouseCatalogQuery } from "../../lib/warehouse-api"
import { useWikiReferences } from "../../lib/use-wiki-references"
import { SECTION_NAMES, wikiSections } from "../../lib/wiki-sections"
import { ChangeKindMark } from "../change-tag"
import { WikiIcon, type WikiIconName } from "../wiki-icon"
import { WikiImage } from "../wiki-image"
import { WikiTip } from "../wiki-tip"
import "./wiki-search-start.css"

/** One suggestion offered before any word is typed. */
export interface StartEntry {
  id: string
  label: string
  to: string
  /** A search this reader made before: picking it types it into the field again. */
  query?: string
  image?: string
  /** A piece of gear stands in its socket, as everywhere on the site. */
  gear?: GearKind
  /** The kind of change of a hero the version in force changed. */
  kind?: string
  icon?: WikiIconName
}

interface StartGroup {
  key: "searches" | "recent" | "changed" | "items" | "sections"
  title: string
  look: "query" | "face" | "icon" | "chip"
  entries: StartEntry[]
}

/**
 * What the search offers before any word: what this reader searched for last, the heroes this reader opened last, the heroes the version in force changed
 * (with the mark of their change), a few finished items, then every section of the Wiki. All of it comes from answers
 * the Wiki already keeps (the hero list, the published changes, the reference catalog, the items catalog).
 */
function useStartGroups(searches: string[]): StartGroup[] {
  const scope = useWikiContext()
  const { href, locale } = scope
  const t = useWikiText()
  const heroes = useQuery(heroCatalogQuery(scope))
  const references = useWikiReferences(scope)
  const items = useQuery(warehouseCatalogQuery("items", scope))
  const changed = useChangedHeroes()
  // Read once when the panel opens; the list only changes when a hero page is opened.
  const [recentCodes] = useState(readRecentHeroes)

  return useMemo(() => {
    // A form a reader opened is remembered by its own code and listed as itself (ADR-024).
    const byCode = new Map(libraryHeroes(heroes.data?.items ?? []).map((hero) => [hero.code, hero]))
    const recent = recentCodes.flatMap((code) => {
      const hero = byCode.get(code)
      return hero
        ? [
            {
              id: hero.id,
              label: hero.name,
              to: href(hero.path ?? `/hero/${hero.code}`),
              image: hero.head?.currentVersion?.url,
            },
          ]
        : []
    })
    const changes = changed.heroes.flatMap((hero) =>
      hero.to
        ? [
            {
              id: hero.id,
              label: hero.name,
              to: hero.to,
              image: hero.shown?.head?.currentVersion?.url,
              kind: hero.kind,
            },
          ]
        : [],
    )
    const finished = new Set(
      (items.data ?? []).flatMap((item) => (item.kind === "items" && item.content.tier === 3 ? [item.id] : [])),
    )
    const fallback = references.data?.fallbackLocale ?? "vi-VN"
    const itemEntries = (references.data?.entities ?? []).flatMap((entity) => {
      const name = referenceTranslation(entity, locale, fallback)?.name
      return entity.kind === "item" && finished.has(entity.id) && entity.icon && entity.destinations?.wiki && name
        ? [{ id: entity.id, label: name, to: entity.destinations.wiki, image: entity.icon, gear: "item" as const }]
        : []
    })
    const sections = wikiSections.map((section) => ({
      id: section.key,
      label: section.key === "updates" ? t(...SECTION_NAMES.updatesShort!) : t(...SECTION_NAMES[section.key]!),
      to: href(section.path),
      icon: section.icon,
    }))

    const groups: StartGroup[] = [
      {
        key: "searches",
        title: t("Tìm gần đây", "Recent searches"),
        look: "query",
        entries: searches.map((query) => ({ id: `search:${query}`, label: query, to: "", query, icon: "clock" })),
      },
      { key: "recent", title: t("Xem gần đây", "Recently viewed"), look: "face", entries: recent.slice(0, 8) },
      {
        key: "changed",
        title: t("Thay đổi ở bản này", "Changed this version"),
        look: "face",
        entries: changes.slice(0, 8),
      },
      { key: "items", title: t("Trang bị cấp 3", "Finished items"), look: "icon", entries: itemEntries.slice(0, 8) },
      { key: "sections", title: t("Các mục", "Sections"), look: "chip", entries: sections },
    ]
    return groups.filter((group) => group.entries.length > 0)
  }, [heroes.data, references.data, items.data, changed.heroes, recentCodes, searches, href, locale, t])
}

/**
 * The panel of the search before any word is typed: suggestions with pictures, in groups. The field keeps the focus;
 * its arrow keys move through every suggestion in reading order, which `entries` hands back to it.
 */
export function WikiSearchStart({
  listId,
  marked,
  entries,
  replace,
  onHover,
  onPick,
  onQuery,
}: {
  listId: string
  marked: number
  /** Receives every suggestion in reading order, so the field's keys can move through them. */
  entries: RefObject<StartEntry[]>
  /** Opens a suggestion in place of the current history entry. */
  replace: boolean
  onHover: (index: number) => void
  /** Called once a suggestion's page opens. */
  onPick: () => void
  /** Types an earlier search into the field again. */
  onQuery: (query: string) => void
}) {
  const t = useWikiText()
  const [searches, setSearches] = useState(readRecentSearches)
  const groups = useStartGroups(searches)
  const flat = groups.flatMap((group) => group.entries)
  useEffect(() => {
    entries.current = flat
  })

  let index = -1
  return (
    <div id={listId} role="listbox" className="wiki-search-start" aria-label={t("Gợi ý", "Suggestions")}>
      {groups.map((group) => (
        <div key={group.key} role="group" aria-labelledby={`${listId}-${group.key}`} data-look={group.look}>
          <div className="wiki-search-start-head">
            <p id={`${listId}-${group.key}`} className="wiki-search-start-title">
              {group.title}
            </p>
            {group.key === "searches" && (
              <button
                type="button"
                className="wiki-search-start-forget"
                onClick={() => {
                  forgetSearches()
                  setSearches([])
                }}
              >
                {t("Xóa", "Clear")}
              </button>
            )}
          </div>
          <div className="wiki-search-start-row">
            {group.entries.map((entry) => {
              index += 1
              const position = index
              if (entry.query !== undefined) {
                const query = entry.query
                return (
                  <button
                    key={entry.id}
                    type="button"
                    id={`${listId}-${position}`}
                    role="option"
                    aria-selected={position === marked}
                    tabIndex={-1}
                    onClick={() => onQuery(query)}
                    onMouseEnter={() => onHover(position)}
                  >
                    <WikiIcon name="clock" size={16} />
                    <span className="wiki-search-start-label">{entry.label}</span>
                  </button>
                )
              }
              return (
                <WikiTip key={entry.id} cut title={entry.label}>
                  <Link
                    id={`${listId}-${position}`}
                    role="option"
                    aria-selected={position === marked}
                    to={entry.to}
                    replace={replace}
                    tabIndex={-1}
                    onClick={onPick}
                    onMouseEnter={() => onHover(position)}
                  >
                    {entry.icon ? (
                      <WikiIcon name={entry.icon} size={20} />
                    ) : entry.gear ? (
                      <GearFrame kind={entry.gear} size={44} empty={!entry.image}>
                        {entry.image && <WikiImage src={entry.image} frameWidth={96} alt="" />}
                      </GearFrame>
                    ) : (
                      <span className="wiki-search-start-picture">
                        {entry.image && (
                          <WikiImage className="wiki-search-start-image" src={entry.image} frameWidth={64} alt="" />
                        )}
                        {entry.kind && (
                          <span className="wiki-search-start-pip">
                            <ChangeKindMark kind={entry.kind} size={16} />
                          </span>
                        )}
                      </span>
                    )}
                    <span className="wiki-search-start-label" data-cut="">
                      {entry.label}
                    </span>
                  </Link>
                </WikiTip>
              )
            })}
          </div>
        </div>
      ))}
    </div>
  )
}
