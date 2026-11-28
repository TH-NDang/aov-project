import type { ReactNode } from "react"
import { Link } from "react-router"
import { useQuery } from "@tanstack/react-query"
import type { CommunityPost, PageCard } from "@aov/community-contracts"
import { profileKindLabels } from "@aov/community-contracts"
import { OfficialName } from "../../../components/official-name"
import { PageMark } from "../../../components/page-mark"
import { RegionMark } from "../../../components/region-mark"
import { StreamIcon } from "../../../components/stream-icon"
import { useStreamLocale } from "../../../components/stream-locale"
import { profileKindEnglish, regionKey, regionName, TimeAgo } from "../../../components/community-ui"
import { communityApi } from "../../../lib/community-api"
import { communityKeys } from "../../../lib/community-keys"
import { useFollowedIds, useFollowPage } from "../../../lib/community-queries"
import { useSignedInAction } from "../../../components/community-signin"
import { AuthorMark } from "./post-comments"
import "./post-head.css"

/**
 * The top line of a post: who wrote it, as a mark and a name, and when. A page writes as itself, and a player's page
 * shows the logo of the team they play for beside the name. A member's post is their own, on no page: their mark and
 * name open their member page unless they hide it. `page` is missing while the list still reads it, and for a member's
 * post. `following` is null for signed-out readers, whose "Follow" asks them to sign in first; a page's own list
 * (`onPage`) has the follow button in the page's head, so its posts have none. `menu` holds the post's other actions,
 * at the end of the line. A page that names its country shows the flag and the country where its kind would be, so a
 * reader sees at once which region a post comes from. On a
 * phone's post page (`detail`) the page's head is out of sight, so a round follow button ends the line instead, also on
 * the page's own list: a plus to follow, a tick once followed, which a press takes back.
 */
export function PostHead({
  post,
  page,
  onPage,
  following,
  menu,
  detail = false,
}: {
  post: CommunityPost
  page?: PageCard | null
  onPage: boolean
  following: Set<string> | null
  menu?: ReactNode
  detail?: boolean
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
  const country = post.asPage ? (page?.country ?? profile.data?.content?.country) : null
  // A person keeps what they are beside the flag; an organization or a team is named by its country.
  const individual = !!page && (page.kind === "PLAYER" || page.kind === "PERSON")
  const region = regionName(country, languageTag)
  const byPage = post.asPage && page
  const to = page && `/pages/${page.code}`
  const member = !post.asPage && post.authorId ? `/members/${post.authorId}` : null
  return (
    <header className="ps-head">
      {byPage ? (
        <Link to={to!} className="ps-head-mark" aria-label={page.name}>
          <PageMark kind={page.kind} name={page.name} url={page.avatarUrl} size={44} />
        </Link>
      ) : member ? (
        <Link to={member} className="ps-head-mark" aria-label={post.authorName}>
          <AuthorMark name={post.authorName} />
        </Link>
      ) : (
        <span className="ps-head-mark">
          <AuthorMark name={post.authorName} />
        </span>
      )}
      <div className="ps-head-text">
        <strong>
          {byPage ? (
            <Link to={to!}>
              <OfficialName name={page.name} official={page.represented} />
            </Link>
          ) : member ? (
            <Link to={member}>{post.authorName}</Link>
          ) : (
            <span>{post.authorName}</span>
          )}
          {byPage && page.team && (
            <Link
              to={`/pages/${page.team.code}`}
              className="ps-head-team"
              title={page.team.name}
              aria-label={text(`Đội ${page.team.name}`, `Team ${page.team.name}`)}
            >
              {page.team.logoUrl ? <img src={page.team.logoUrl} alt="" /> : <span>{page.team.name}</span>}
            </Link>
          )}
        </strong>
        <span className="ps-head-meta">
          {!post.asPage ? (
            <span className="ps-head-region" title={regionName(post.authorRegion, languageTag) ?? undefined}>
              <RegionMark code={post.authorRegion} size={16} />
              {text("Thành viên cộng đồng", "Community member")}
            </span>
          ) : region && individual ? (
            <span className="ps-head-region" title={region}>
              <RegionMark code={regionKey(country)} size={16} />
              {text(profileKindLabels[page.kind], profileKindEnglish[page.kind])}
            </span>
          ) : region ? (
            <span className="ps-head-region">
              <RegionMark code={regionKey(country)} size={16} />
              {region}
            </span>
          ) : (
            page && <span>{text(profileKindLabels[page.kind], profileKindEnglish[page.kind])}</span>
          )}
          {(!post.asPage || page) && <span aria-hidden="true">·</span>}
          <TimeAgo value={post.createdAt} />
          {post.pinned && (
            <>
              <span aria-hidden="true">·</span>
              <span className="ps-head-pinned">
                <StreamIcon name="pin" size={13} />
                {text("Đã ghim", "Pinned")}
              </span>
            </>
          )}
        </span>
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
    <button
      type="button"
      className="ps-head-follow-mark"
      aria-pressed={following}
      aria-label={
        following
          ? text(`Đang theo dõi ${name}. Bấm để bỏ theo dõi`, `Following ${name}. Press to unfollow`)
          : text(`Theo dõi ${name}`, `Follow ${name}`)
      }
      title={following ? text("Đang theo dõi", "Following") : text("Theo dõi", "Follow")}
      disabled={busy}
      onClick={() => onToggle(!following)}
    >
      <StreamIcon name={following ? "check" : "plus"} size={20} />
    </button>
  )
}
