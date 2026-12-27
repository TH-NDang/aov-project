import type { ReactNode } from "react"
import { Link } from "react-router"
import { useQuery } from "@tanstack/react-query"
import type { CommunityPost, PageCard } from "@aov/community-contracts"
import { OfficialName } from "../../../components/official-name"
import { PageMark } from "../../../components/page-mark"
import { RegionMark } from "../../../components/region-mark"
import { StoredPicture } from "../../../components/stored-picture"
import { StreamIcon } from "../../../components/stream-icon"
import { useStreamLocale } from "../../../components/stream-locale"
import { regionKey, regionName, TimeAgo } from "../../../components/community-ui"
import { communityApi } from "../../../lib/community-api"
import { communityKeys } from "../../../lib/community-keys"
import { useFollowedIds, useFollowPage } from "../../../lib/community-queries"
import { useSignedInAction } from "../../../components/community-signin"
import { compactCount } from "../model/channel-model"
import { AuthorMark } from "./post-comments"
import "./post-head.css"
import { MetaFacts } from "@aov/ui/components/meta-facts"
import { TeamName } from "../../../components/team-name"
import { Tip } from "../../../components/stream-tip"

/**
 * The top of a post: the writer's mark, then their name with its marks after it (the verified tick, a player's team
 * logo, and last the flag of their region), and the time under the name. What the writer is (player, member…) is not
 * spelled out. `views` are how often the post was read, said after the time once there are any. A member's post is their own, on no page: their mark and name open their member page unless they hide
 * it. `page` is missing while the list still reads it, and for a member's post. `following` is null for signed-out
 * readers, whose "Follow" asks them to sign in first; a page's own list (`onPage`) has the follow button in the page's
 * head, so its posts have none. `menu` holds the post's other actions, at the end of the line. On a phone's post page
 * (`detail`) the page's head is out of sight, so a round follow button ends the line instead, also on the page's own
 * list: a plus to follow, a tick once followed, which a press takes back.
 */
export function PostHead({
  post,
  page,
  onPage,
  following,
  menu,
  detail = false,
  views,
}: {
  post: CommunityPost
  page?: PageCard | null
  onPage: boolean
  following: Set<string> | null
  menu?: ReactNode
  detail?: boolean
  views: number
}) {
  const { text, languageTag } = useStreamLocale()
  const follow = useFollowPage()
  const signedIn = useSignedInAction()
  // A page's own list passes no follows, so its post page reads them here.
  const followed = useFollowedIds()
  // A card from an older service carries no country; the page's profile, shared with the page itself, does.
  const profile = useQuery({
    queryKey: communityKeys.publicPage(page?.id ?? ""),
    queryFn: () => communityApi.page(page!.id),
    enabled: !!page && post.asPage && page.country === undefined,
    staleTime: 10 * 60_000,
    retry: false,
  })
  // A page's flag follows the country it names; a member's, the region they chose.
  const country = post.asPage ? (page?.country ?? profile.data?.content?.country) : post.authorRegion
  const region = regionName(country, languageTag)
  const byPage = post.asPage && page
  const to = page && `/pages/${page.code}`
  const member = !post.asPage && post.authorId ? `/members/${post.authorId}` : null
  return (
    <header className="ps-head">
      {byPage ? (
        <Link to={to!} className="ps-head-mark" aria-label={page.name}>
          <PageMark kind={page.kind} code={page.code} name={page.name} url={page.avatarUrl} size={44} />
        </Link>
      ) : member ? (
        <Link to={member} className="ps-head-mark" aria-label={post.authorName}>
          <AuthorMark name={post.authorName} profileKey={post.authorProfileKey} />
        </Link>
      ) : (
        <span className="ps-head-mark">
          <AuthorMark name={post.authorName} profileKey={post.authorProfileKey} />
        </span>
      )}
      <div className="ps-head-text">
        <strong>
          {byPage ? (
            <Link to={to!}>
              <OfficialName name={page.name} official={page.represented ? "PAGE" : null} />
            </Link>
          ) : member ? (
            <Link to={member}>{post.authorName}</Link>
          ) : (
            <span>{post.authorName}</span>
          )}
          {byPage && page.team && (
            <Tip label={page.team.name} cut>
              <Link
                to={`/pages/${page.team.code}`}
                className="ps-head-team"
                aria-label={text(`Đội ${page.team.name}`, `Team ${page.team.name}`)}
              >
                {page.team.logoUrl ? (
                  <StoredPicture src={page.team.logoUrl} alt="" />
                ) : (
                  <span>
                    <TeamName team={page.team} bare />
                  </span>
                )}
              </Link>
            </Tip>
          )}
          {region && (
            <Tip label={region}>
              <span className="ps-head-flag" role="img" aria-label={region}>
                <RegionMark code={regionKey(country)} size={18} />
              </span>
            </Tip>
          )}
        </strong>
        <MetaFacts
          className="ps-head-meta"
          facts={[
            { key: "when", value: <TimeAgo value={post.createdAt} /> },
            views > 0 && {
              key: "views",
              icon: <StreamIcon name="eye" size={13} />,
              label: text("Lượt xem", "Views"),
              value: compactCount(views, languageTag),
            },
            post.pinned && {
              key: "pinned",
              icon: <StreamIcon name="pin" size={13} />,
              tone: "accent",
              value: text("Đã ghim", "Pinned"),
            },
          ]}
        />
      </div>
      {byPage && detail && (
        <FollowMark
          name={page.name}
          following={!!(following ?? followed)?.has(page.id)}
          busy={follow.isPending}
          onToggle={(next) =>
            signedIn(text(`Đăng nhập để theo dõi ${page.name}.`, `Sign in to follow ${page.name}.`), () =>
              follow.mutate({ pageId: page.id, following: next }),
            )
          }
        />
      )}
      {byPage && !detail && !onPage && !following?.has(page.id) && (
        <button
          type="button"
          className="ps-head-follow"
          disabled={follow.isPending}
          onClick={() =>
            signedIn(text(`Đăng nhập để theo dõi ${page.name}.`, `Sign in to follow ${page.name}.`), () =>
              follow.mutate({ pageId: page.id, following: true }),
            )
          }
          aria-label={text(`Theo dõi ${page.name}`, `Follow ${page.name}`)}
        >
          {text("Theo dõi", "Follow")}
        </button>
      )}
      {menu}
    </header>
  )
}

/** Follow as a round mark: a plus while the reader does not follow the page, a tick once they do. */
function FollowMark({
  name,
  following,
  busy,
  onToggle,
}: {
  name: string
  following: boolean
  busy: boolean
  onToggle: (next: boolean) => void
}) {
  const { text } = useStreamLocale()
  return (
    <Tip label={following ? text("Đang theo dõi", "Following") : text("Theo dõi", "Follow")}>
      <button
        type="button"
        className="ps-head-follow-mark"
        aria-pressed={following}
        aria-label={
          following
            ? text(`Đang theo dõi ${name}. Bấm để bỏ theo dõi`, `Following ${name}. Press to unfollow`)
            : text(`Theo dõi ${name}`, `Follow ${name}`)
        }
        disabled={busy}
        onClick={() => onToggle(!following)}
      >
        <StreamIcon name={following ? "check" : "plus"} size={20} />
      </button>
    </Tip>
  )
}
