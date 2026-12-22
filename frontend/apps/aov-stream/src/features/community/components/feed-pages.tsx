import { Link } from "react-router"
import { useInfiniteQuery } from "@tanstack/react-query"
import type { CommunityProfile } from "@aov/community-contracts"
import { MetaFacts } from "@aov/ui/components/meta-facts"
import { SocialPlatformIcon } from "@aov/ui/components/social-platform-icon"
import { useSignedInAction } from "../../../components/community-signin"
import { followersLabel, regionKey, regionName } from "../../../components/community-ui"
import { OfficialName } from "../../../components/official-name"
import { ProfileMark } from "../../../components/page-mark"
import { RegionMark } from "../../../components/region-mark"
import { StreamIcon } from "../../../components/stream-icon"
import { Tip } from "../../../components/stream-tip"
import { useStreamLocale } from "../../../components/stream-locale"
import { useFollowedIds, useFollowPage } from "../../../lib/community-queries"
import { CREATORS_PATH } from "../../../lib/people-lists"
import { usePagePictures } from "../../../lib/page-pictures"
import { PAGE_SCOPES, pageListQuery, type PageScope } from "../../../lib/search-queries"
import "./feed-pages.css"

/** Every page of one scope, read whole: they are few (organizations, circuits, a few dozen creators). */
function useAllPages(scope: PageScope) {
  const query = useInfiniteQuery({ ...pageListQuery(scope, "", 100), staleTime: 5 * 60_000 })
  return { query, items: query.data?.pages.flatMap((page) => page.items) ?? [] }
}

/**
 * The pages the feed's posts come from, to follow: who organizes and the circuits, organizations on their cover and
 * circuits as their mark. The creators have their own list, which this one points to.
 */
export function FeedPages() {
  const { text } = useStreamLocale()
  const organizations = useAllPages(PAGE_SCOPES[0]!)
  const circuits = useAllPages(PAGE_SCOPES[1]!)
  const creators = useAllPages(PAGE_SCOPES[2]!)
  const loading = [organizations, circuits, creators].some(({ query }) => query.isPending)
  if (loading)
    return (
      <div className="fp" role="status" aria-label={text("Đang tải trang", "Loading pages")}>
        <div className="hub-skeleton fp-org-ghost" />
        <div className="hub-skeleton-rows" />
      </div>
    )
  return (
    <div className="fp">
      {organizations.items.length > 0 && (
        <section aria-labelledby="fp-organizations">
          <h2 id="fp-organizations" className="fp-title">
            {text("Tổ chức", "Organizations")}
          </h2>
          <ul className="fp-orgs">
            {organizations.items.map((profile) => (
              <OrganizationCard key={profile.id} profile={profile} />
            ))}
          </ul>
        </section>
      )}
      {circuits.items.length > 0 && (
        <section aria-labelledby="fp-circuits">
          <h2 id="fp-circuits" className="fp-title">
            {text("Hệ thống giải", "Tournament circuits")}
          </h2>
          <ul className="fp-circuits">
            {circuits.items.map((profile) => (
              <CircuitTile key={profile.id} profile={profile} />
            ))}
          </ul>
        </section>
      )}
      {creators.items.length > 0 && (
        <CreatorsLink count={creators.query.data?.pages[0]?.totalElements ?? creators.items.length} />
      )}
    </div>
  )
}

/** Follow or stop following; a visitor is asked to sign in first. */
export function FollowChip({
  profile,
  compact = false,
  overPicture = false,
}: {
  profile: CommunityProfile
  compact?: boolean
  overPicture?: boolean
}) {
  const { text } = useStreamLocale()
  const following = useFollowedIds()
  const follow = useFollowPage()
  const signedIn = useSignedInAction()
  const name = profile.content?.name || profile.code
  const followed = following?.has(profile.id) ?? false
  const state = followed ? text("Đang theo dõi", "Following") : text("Theo dõi", "Follow")
  const button = (
    <button
      type="button"
      className={`cp-follow-chip${followed ? "" : " cp-follow-primary"}${compact ? " cp-follow-icon" : ""}`}
      data-over-picture={overPicture || undefined}
      aria-pressed={followed}
      aria-label={text(`Theo dõi ${name}`, `Follow ${name}`)}
      disabled={follow.isPending}
      onClick={() =>
        signedIn(text("Đăng nhập để theo dõi trang.", "Sign in to follow pages."), () =>
          follow.mutate({ pageId: profile.id, following: !followed }),
        )
      }
    >
      <StreamIcon name={followed ? "check" : "plus"} size={14} />
      {!compact && <span className="cp-follow-label">{state}</span>}
    </button>
  )
  // A bare sign says in words what it does when pointed at.
  return compact ? <Tip label={state}>{button}</Tip> : button
}

function Where({ profile }: { profile: CommunityProfile }) {
  const { languageTag } = useStreamLocale()
  const region = regionName(profile.content?.country, languageTag)
  return (
    <MetaFacts
      oneLine
      facts={[
        region && {
          key: "region",
          icon: <RegionMark code={regionKey(profile.content?.country)} size={14} />,
          value: region,
        },
        profile.followers > 0 && { key: "followers", value: followersLabel(profile.followers) },
      ]}
    />
  )
}

/** An organization on its cover (its YouTube channel's when it has none), its picture standing on the cover's edge. */
function OrganizationCard({ profile }: { profile: CommunityProfile }) {
  const name = profile.content?.name || profile.code
  const { avatarUrl, coverUrl, pending } = usePagePictures(profile, { cover: true })
  // The picture stands in for a cover only once no banner can come, so the cover is not drawn twice.
  const cover = coverUrl || (pending ? null : avatarUrl)
  return (
    <li className="fp-org">
      <span className="fp-org-cover">{cover && <img src={cover} alt="" loading="lazy" />}</span>
      <span className="fp-org-mark">
        <ProfileMark profile={profile} size={56} />
      </span>
      <span className="fp-org-text">
        <Link to={`/pages/${profile.code}`}>
          <OfficialName name={name} official={profile.represented} />
        </Link>
        <Where profile={profile} />
      </span>
      <span className="fp-org-follow">
        <FollowChip profile={profile} compact overPicture />
      </span>
    </li>
  )
}

/** A circuit as its mark, the way the tournaments draw it. */
function CircuitTile({ profile }: { profile: CommunityProfile }) {
  const name = profile.content?.name || profile.code
  return (
    <li className="fp-circuit">
      <ProfileMark profile={profile} size={52} />
      <span className="fp-circuit-text">
        <Link to={`/pages/${profile.code}`}>{name}</Link>
        <Where profile={profile} />
      </span>
    </li>
  )
}

/** The creators have a list of their own beside the teams and players; the pages to follow point to it. */
function CreatorsLink({ count }: { count: number }) {
  const { text, languageTag } = useStreamLocale()
  const shown = count.toLocaleString(languageTag)
  return (
    <section aria-labelledby="fp-creators">
      <h2 id="fp-creators" className="fp-title">
        {text("Nhà sáng tạo", "Creators")}
      </h2>
      <Link className="fp-creators-link" to={CREATORS_PATH}>
        <SocialPlatformIcon url="https://www.youtube.com/" size={22} />
        <span>
          <b>{text(`${shown} kênh YouTube Liên Quân`, `${shown} Arena of Valor YouTube channels`)}</b>
          <small>
            {text("Video mới và số người đăng ký của từng kênh", "Each channel's newest videos and subscribers")}
          </small>
        </span>
        <StreamIcon name="chevronRight" size={18} />
      </Link>
    </section>
  )
}
