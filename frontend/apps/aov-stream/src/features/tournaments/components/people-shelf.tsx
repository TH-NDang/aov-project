import { useState, type ReactNode } from "react"
import { Link } from "react-router"
import { useInfiniteQuery } from "@tanstack/react-query"
import type { CompetitionParticipant } from "@aov/community-contracts"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { regionName } from "../../../components/community-ui"
import { Jersey } from "../../../components/jersey"
import { PlayerMark } from "../../../components/player-mark"
import { RegionMark } from "../../../components/region-mark"
import { StreamIcon } from "../../../components/stream-icon"
import { StreamImage } from "../../../components/stream-image"
import { useStreamLocale } from "../../../components/stream-locale"
import { participantPath } from "../../../lib/participant-model"
import { participantsQuery } from "../../../lib/tournament-api"
import { PEOPLE_LISTS, peopleListPath } from "../../../lib/people-lists"
import "./people-shelf.css"

/** Tiles of one kind: a row of the widest shelf. */
const TILES = 8

type Kind = CompetitionParticipant["kind"]

/**
 * Who plays in the published competitions, one kind at a time: the teams, the players and the staff, those seen last
 * first, with the way to all of them. A tab names its kind and how many there are, so the shelf needs no title.
 */
export function PeopleShelf() {
  const { text, languageTag } = useStreamLocale()
  const [kind, setKind] = useState<Kind>("TEAM")
  const lists = {
    TEAM: useInfiniteQuery(participantsQuery("TEAM", "", TILES)),
    PLAYER: useInfiniteQuery(participantsQuery("PLAYER", "", TILES)),
    PERSON: useInfiniteQuery(participantsQuery("PERSON", "", TILES)),
  }
  const total = (of: Kind) => lists[of].data?.pages[0]?.totalElements ?? 0
  const shown = lists[kind].data?.pages[0]
  if (!PEOPLE_LISTS.some(({ kind: of }) => total(of) > 0)) return null
  return (
    <section className="tn-directory-part ps-shelf" aria-labelledby="people-shelf">
      <h2 id="people-shelf" className="sr-only">
        {text("Đội tuyển, tuyển thủ và nhân sự", "Teams, players and staff")}
      </h2>
      <div className="ps-shelf-head">
        <div className="ps-shelf-tabs" role="tablist" aria-label={text("Ai thi đấu", "Who plays")}>
          {PEOPLE_LISTS.map(({ kind: of, name }) => (
            <button
              key={of}
              type="button"
              role="tab"
              aria-selected={kind === of}
              aria-controls="people-shelf-wall"
              onClick={() => setKind(of)}
            >
              {text(...name)}
              <small>{total(of).toLocaleString(languageTag)}</small>
            </button>
          ))}
        </div>
        <Link className="ps-shelf-all" to={peopleListPath(kind)}>
          {text("Xem tất cả", "See all")}
          <StreamIcon name="arrow" size={15} />
        </Link>
      </div>
      <ul id="people-shelf-wall" role="tabpanel" className="ps-wall" data-kind={kind}>
        {shown
          ? shown.items.map((item) => <PersonTile key={item.id} item={item} />)
          : Array.from({ length: TILES }, (_, index) => (
              <li key={index} className="ps-tile" aria-hidden="true">
                <span className="hub-skeleton ps-tile-ghost" />
              </li>
            ))}
        {/* On a phone the row ends with the way to all of them, where the thumb already is. */}
        {shown && shown.totalElements > shown.items.length && (
          <li className="ps-tile ps-tile-more">
            <span className="ps-tile-mark">
              <StreamIcon name="arrow" size={22} />
            </span>
            <strong>
              <Link to={peopleListPath(kind)}>{text("Xem tất cả", "See all")}</Link>
            </strong>
            <span>{shown.totalElements.toLocaleString(languageTag)}</span>
          </li>
        )}
      </ul>
    </section>
  )
}

/** One team, player or staff member: the logo, the shirt in the team's colours, or the initial, over the name. */
export function PersonTile({ item }: { item: CompetitionParticipant }) {
  const { text, languageTag } = useStreamLocale()
  const region = regionName(item.country, languageTag)
  const size = usePageLayout() === "compact" ? 68 : 84
  const mark =
    item.kind === "TEAM" ? (
      <StreamImage src={item.imageUrl} darkSrc={item.imageDarkUrl} logo name={item.shortName || item.name} />
    ) : item.kind === "PLAYER" ? (
      <Jersey name={item.name} logoUrl={item.team?.logoUrl} logoDarkUrl={item.team?.logoDarkUrl} size={size} />
    ) : (
      <PlayerMark name={item.name} size={size - 10} round />
    )
  const note: ReactNode =
    item.kind !== "TEAM" && item.team
      ? item.team.shortName || item.team.name
      : region && (
          <>
            <RegionMark code={item.country} size={16} /> {region}
          </>
        )
  return (
    <li className="ps-tile">
      <span className="ps-tile-mark">{mark}</span>
      <strong>
        <Link to={participantPath(item)}>{item.name}</Link>
      </strong>
      {note && <span>{note}</span>}
      {item.kind === "TEAM" && (
        <small>
          {text(
            `${item.competitions} giải`,
            `${item.competitions} ${item.competitions === 1 ? "tournament" : "tournaments"}`,
          )}
        </small>
      )}
    </li>
  )
}
