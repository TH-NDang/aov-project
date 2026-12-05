import { Link } from "react-router"
import { useInfiniteQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import type { FollowedEntity, FollowKind } from "@aov/community-contracts"
import { InfiniteScroll } from "@aov/ui/components/infinite-scroll"
import { nextPageOf } from "@aov/ui/lib/page-slice"
import { playerName } from "@aov/ui/lib/player-name"
import { StreamIcon } from "../../../components/stream-icon"
import { StreamImage } from "../../../components/stream-image"
import { useStreamLocale } from "../../../components/stream-locale"
import { communityApi } from "../../../lib/community-api"
import { communityKeys } from "../../../lib/community-keys"
import { useCommunitySession } from "../../../lib/stream-auth"

const kindNames: Record<FollowKind, readonly [string, string]> = {
  competitions: ["Giải đấu", "Tournament"],
  teams: ["Đội tuyển", "Team"],
  players: ["Tuyển thủ", "Player"],
  people: ["Nhân sự", "Staff"],
}

/** Where a followed competition, team, player or person opens: its own page, or a person's published page. */
const addressOf = (entity: FollowedEntity) =>
  entity.kind === "people" && entity.code ? `/pages/${entity.code}` : `/${entity.kind}/${entity.id}`

/**
 * The competitions, teams, players and people the reader follows without a page (spec 04, follows), as tiles like
 * the followed pages, the latest first and more as the reader scrolls. Each can be let go of in place; one no longer
 * on show keeps its tile, named as such.
 */
export function FollowedEntities() {
  const { text } = useStreamLocale()
  const session = useCommunitySession()
  const client = useQueryClient()
  const rows = useInfiniteQuery({
    queryKey: communityKeys.entityFollows(session.revision),
    initialPageParam: 0,
    queryFn: ({ pageParam }) => communityApi.entityFollows(pageParam),
    getNextPageParam: nextPageOf,
    enabled: session.status === "authenticated",
  })
  const unfollow = useMutation({
    mutationFn: (entity: FollowedEntity) => communityApi.followEntity(entity.kind, entity.id, false),
    onSuccess: () => client.invalidateQueries({ queryKey: communityKeys.entityFollowAll }),
  })
  const items = rows.data?.pages.flatMap((page) => page.items) ?? []
  if (rows.isLoadingError) return <p className="cp-error">{rows.error.message}</p>
  if (!items.length) return null
  return (
    <section className="cp-section" aria-labelledby="account-entity-follows">
      <div className="tn-heading" data-flush="">
        <h2 id="account-entity-follows">{text("Giải đấu, đội và tuyển thủ", "Tournaments, teams and players")}</h2>
      </div>
      <ul className="ac-follows">
        {items.map((entity) => {
          const known = entity.kind === "players" ? playerName(entity.name) : entity.name
          const name = known ?? text("Không còn hiển thị", "No longer shown")
          return (
            <li key={`${entity.kind}:${entity.id}`} className="ac-follow">
              <StreamImage src={entity.imageUrl} logo name={name} className="ac-follow-image" />
              {entity.name ? (
                <Link to={addressOf(entity)} className="ac-follow-name">
                  {name}
                </Link>
              ) : (
                <span className="ac-follow-name">{name}</span>
              )}
              <small className="ac-follow-meta">{text(...kindNames[entity.kind])}</small>
              <button
                type="button"
                className="ac-follow-off"
                disabled={unfollow.isPending}
                onClick={() => unfollow.mutate(entity)}
                aria-label={text(`Bỏ theo dõi ${name}`, `Unfollow ${name}`)}
              >
                <StreamIcon name="heart" size={14} />
                {text("Bỏ theo dõi", "Unfollow")}
              </button>
            </li>
          )
        })}
        <InfiniteScroll query={rows} label={text("Đang tải thêm", "Loading more")} />
      </ul>
      {unfollow.isError && (
        <p className="cp-field-error" role="alert">
          {unfollow.error.message}
        </p>
      )}
    </section>
  )
}
