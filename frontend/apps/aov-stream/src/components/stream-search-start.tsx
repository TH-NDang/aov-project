import { useEffect, useMemo, useState, type RefObject } from "react"
import { Link } from "react-router"
import { useInfiniteQuery, useQuery } from "@tanstack/react-query"
import { CompetitionLogo, StatusBadge } from "./competition-card"
import { GROUP_NAMES } from "./stream-search-matches"
import { StreamIcon, type StreamIconName } from "./stream-icon"
import { StreamImage } from "./stream-image"
import { useStreamLocale } from "./stream-locale"
import { competitionStatus } from "../lib/competition-model"
import { participantPath } from "../lib/participant-model"
import { forgetSearches, readRecentSearches } from "../lib/recent-searches"
import { leadingCompetitions } from "../lib/search-model"
import { shortCompetitionName } from "../lib/season-name"
import { competitionCatalogQuery, participantsQuery } from "../lib/tournament-api"
import { useBrowseTotals, type SearchTab } from "../lib/use-search-kind-list"
import type { SuggestionKey } from "../lib/use-search-suggestions"
import "./stream-search-start.css"

/**
 * One entry offered before any word is typed. `search` marks a past search, which types its words again; `tab` a kind
 * to browse in full.
 */
export interface StartEntry {
  id: string
  to: string
  label: string
  search?: string
  tab?: SearchTab
}

const TILES = 4
const CRESTS = 8
const KIND_ICONS: Partial<Record<SuggestionKey, StreamIconName>> = {
  TEAM: "shield",
  PLAYER: "user",
  PERSON: "users",
  PAGE: "building",
  COMPETITION: "trophy",
}

/**
 * What the search offers before any word: the reader's last searches as chips, every kind to browse in full with how
 * many there are, the competitions under way (else the next or the last ones) as tiles, then the teams seen last as a
 * row of crests. The field keeps the focus; its arrow keys move through every entry in reading order, which `entries`
 * hands back to it.
 */
export function StreamSearchStart({
  listId,
  marked,
  entries,
  onHover,
  onPick,
  onSearch,
  onTab,
}: {
  listId: string
  marked: number
  entries: RefObject<StartEntry[]>
  onHover: (index: number) => void
  onPick: () => void
  /** Types a past search into the field again. */
  onSearch: (words: string) => void
  onTab: (tab: SearchTab) => void
}) {
  const { text, languageTag } = useStreamLocale()
  const [recent, setRecent] = useState(readRecentSearches)
  const totals = useBrowseTotals(true)
  const catalog = useQuery(competitionCatalogQuery)
  const teams = useInfiniteQuery(participantsQuery("TEAM", "", CRESTS))
  const competitions = useMemo(() => leadingCompetitions(catalog.data ?? [], TILES), [catalog.data])
  const teamItems = teams.data?.pages[0]?.items.slice(0, CRESTS) ?? []
  const words = recent.map((search) => ({ id: `q:${search}`, to: "", label: search, search }))
  const kinds = totals.map(({ key, total }) => ({
    id: `tab:${key}`,
    to: "",
    label: text(...GROUP_NAMES[key]),
    tab: key,
    total,
  }))
  const tiles = competitions.map((entry) => ({
    id: entry.id,
    to: `/competitions/${entry.id}`,
    label: shortCompetitionName(entry),
  }))
  const crests = teamItems.map((item) => ({
    id: item.id,
    to: participantPath(item),
    label: item.shortName || item.name,
  }))
  const flat = [...words, ...kinds, ...tiles, ...crests]
  useEffect(() => {
    entries.current = flat
  })

  let index = -1
  const option = (entry: StartEntry) => {
    index += 1
    const position = index
    return {
      id: `${listId}-${position}`,
      role: "option",
      "aria-selected": position === marked,
      tabIndex: -1,
      to: entry.to,
      onClick: () => (entry.search ? onSearch(entry.search) : entry.tab ? onTab(entry.tab) : onPick()),
      onMouseEnter: () => onHover(position),
    }
  }
  const loading = catalog.isPending || teams.isPending

  return (
    <div id={listId} role="listbox" className="hub-start" aria-label={text("Gợi ý", "Suggestions")}>
      {words.length > 0 && (
        <div role="group" aria-labelledby={`${listId}-recent`} className="hub-start-group">
          <div className="hub-start-head">
            <p id={`${listId}-recent`}>{text("Tìm gần đây", "Recent")}</p>
            <button
              type="button"
              tabIndex={-1}
              onClick={() => {
                forgetSearches()
                setRecent([])
              }}
            >
              {text("Xóa", "Clear")}
            </button>
          </div>
          <div className="hub-start-words">
            {words.map((entry) => {
              const { to: _to, ...props } = option(entry)
              return (
                <button key={entry.id} type="button" {...props}>
                  <StreamIcon name="clock" size={14} />
                  {entry.label}
                </button>
              )
            })}
          </div>
        </div>
      )}
      {kinds.length > 0 && (
        <div role="group" aria-labelledby={`${listId}-kinds`} className="hub-start-group">
          <div className="hub-start-head">
            <p id={`${listId}-kinds`}>{text("Xem theo loại", "Browse")}</p>
          </div>
          <div className="hub-start-kinds">
            {kinds.map((entry) => {
              const { to: _to, ...props } = option(entry)
              return (
                <button key={entry.id} type="button" {...props}>
                  <StreamIcon name={KIND_ICONS[entry.tab] ?? "list"} size={18} />
                  <span>{entry.label}</span>
                  <small>{entry.total.toLocaleString(languageTag)}</small>
                </button>
              )
            })}
          </div>
        </div>
      )}
      {(tiles.length > 0 || catalog.isPending) && (
        <div role="group" aria-labelledby={`${listId}-competitions`} className="hub-start-group">
          <div className="hub-start-head">
            <p id={`${listId}-competitions`}>{text("Giải đấu", "Tournaments")}</p>
          </div>
          <div className="hub-start-tiles">
            {catalog.isPending
              ? Array.from({ length: TILES }, (_, key) => (
                  <span key={key} className="hub-skeleton hub-start-tile-ghost" />
                ))
              : competitions.map((entry, at) => {
                  const { tournament } = entry.content
                  return (
                    <Link key={entry.id} className="hub-start-tile" title={tournament.name} {...option(tiles[at]!)}>
                      <CompetitionLogo
                        name={tournament.name}
                        url={tournament.logoUrl}
                        darkUrl={tournament.logoDarkUrl}
                        circuit={entry.content.circuit}
                        size="card"
                      />
                      <strong>{tiles[at]!.label}</strong>
                      <StatusBadge status={competitionStatus(entry.content)} size="small" />
                    </Link>
                  )
                })}
          </div>
        </div>
      )}
      {crests.length > 0 && (
        <div role="group" aria-labelledby={`${listId}-teams`} className="hub-start-group">
          <div className="hub-start-head">
            <p id={`${listId}-teams`}>{text("Đội tuyển", "Teams")}</p>
          </div>
          <div className="hub-start-crests">
            {teamItems.map((item, at) => (
              <Link key={item.id} className="hub-start-crest" title={item.name} {...option(crests[at]!)}>
                <StreamImage src={item.imageUrl} darkSrc={item.imageDarkUrl} logo name={item.shortName || item.name} />
                <small>{crests[at]!.label}</small>
              </Link>
            ))}
          </div>
        </div>
      )}
      {!loading && flat.length === 0 && (
        <p className="hub-start-empty">
          {text("Gõ tên đội, tuyển thủ hoặc giải đấu.", "Type a team, player or tournament.")}
        </p>
      )}
    </div>
  )
}
