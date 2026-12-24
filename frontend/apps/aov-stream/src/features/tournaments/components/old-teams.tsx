import { useMemo } from "react"
import { useInfiniteQuery } from "@tanstack/react-query"
import type { CompetitionParticipant } from "@aov/community-contracts"
import { InfiniteScroll } from "@aov/ui/components/infinite-scroll"
import { ParticipantCard } from "../../../components/participant-card"
import { StreamIcon } from "../../../components/stream-icon"
import { useStreamLocale } from "../../../components/stream-locale"
import { listedShortNames } from "../../../lib/participant-model"
import { participantsQuery } from "../../../lib/tournament-api"
import { useEntryState } from "../../../lib/use-entry-state"
import { REMOTE_FROM, useSettled } from "../../../lib/use-search-suggestions"
import "./old-teams.css"

/**
 * The teams that have not played for a year, hundreds of them, behind a field of their own: what it finds, teams then
 * players, stands under it. Teams that play now are found too, since a reader need not know who still does.
 */
export function OldTeams({ resting, firstYear }: { resting: number; firstYear?: number | null }) {
  const { text, languageTag } = useStreamLocale()
  const [value, setValue] = useEntryState<string>("old-teams", "")
  const term = useSettled(value.trim(), 200)
  if (!resting) return null
  const count = resting.toLocaleString(languageTag)
  return (
    <section className="tp-old" aria-labelledby="tp-old">
      <header>
        <div>
          <h2 id="tp-old">{text("Đội lâu không thi đấu", "Teams that no longer play")}</h2>
          <p>
            {firstYear
              ? text(`${count} đội từ năm ${firstYear}`, `${count} teams since ${firstYear}`)
              : text(`${count} đội`, `${count} teams`)}
          </p>
        </div>
        <label className="tp-old-field">
          <StreamIcon name="search" size={16} />
          <input
            type="search"
            enterKeyHint="search"
            autoComplete="off"
            maxLength={100}
            aria-label={text("Tìm đội, tuyển thủ cũ", "Search former teams and players")}
            placeholder={text("Tìm đội, tuyển thủ cũ", "Search former teams, players")}
            value={value}
            onChange={(event) => setValue(event.target.value)}
          />
        </label>
      </header>
      {term.length >= REMOTE_FROM && <Found term={term} />}
    </section>
  )
}

function Found({ term }: { term: string }) {
  const { text } = useStreamLocale()
  const teams = useInfiniteQuery(participantsQuery("TEAM", term, 24))
  const players = useInfiniteQuery(participantsQuery("PLAYER", term, 24))
  const found = (query: typeof teams) => query.data?.pages.flatMap((page) => page.items) ?? []
  if (teams.isPending || players.isPending)
    return <div className="hub-skeleton-rows" role="status" aria-label={text("Đang tìm", "Searching")} />
  if (teams.isLoadingError || players.isLoadingError)
    return (
      <div className="hub-state" role="alert">
        <h3>{text("Chưa tìm được", "The search failed")}</h3>
        <button
          type="button"
          className="cp-button"
          onClick={() => void Promise.all([teams.refetch(), players.refetch()])}
        >
          {text("Thử lại", "Retry")}
        </button>
      </div>
    )
  const [clubs, people] = [found(teams), found(players)]
  if (!clubs.length && !people.length)
    return (
      <div className="hub-state">
        <h3>{text(`Không có đội hay tuyển thủ nào tên “${term}”`, `No team or player is called “${term}”`)}</h3>
      </div>
    )
  // The players wait until every team found is on show, so the two lists do not grow at once.
  const next = teams.hasNextPage ? teams : players
  return (
    <>
      <Cards items={clubs} />
      {!teams.hasNextPage && <Cards items={people} />}
      <InfiniteScroll
        query={next}
        label={text("Đang tải thêm", "Loading more")}
        retryLabel={text("Tải lại phần tiếp theo", "Load the next part again")}
      />
    </>
  )
}

function Cards({ items }: { items: CompetitionParticipant[] }) {
  const shorts = useMemo(() => listedShortNames(items), [items])
  if (!items.length) return null
  return (
    <ul className="pt-cards" data-kind={items[0]!.kind}>
      {items.map((item) => (
        <ParticipantCard key={item.id} item={item} short={shorts.get(item.id)} />
      ))}
    </ul>
  )
}
