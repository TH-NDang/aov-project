import { Link, Navigate, useSearchParams } from "react-router"
import { useInfiniteQuery } from "@tanstack/react-query"
import type { CommunityProfile } from "@aov/community-contracts"
import { MetaFacts } from "@aov/ui/components/meta-facts"
import { SocialPlatformIcon } from "@aov/ui/components/social-platform-icon"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { followersLabel, regionKey, regionName } from "../../../components/community-ui"
import { OfficialName } from "../../../components/official-name"
import { ProfileMark } from "../../../components/page-mark"
import { RegionMark } from "../../../components/region-mark"
import { PageBar } from "../../../components/page-bar"
import { StreamHead } from "../../../components/stream-head"
import { StreamIcon } from "../../../components/stream-icon"
import { useStreamLocale } from "../../../components/stream-locale"
import { StreamShell } from "../../../components/stream-shell"
import { CREATORS_PATH, exploreTarget } from "../../../lib/people-lists"
import { usePagePictures } from "../../../lib/page-pictures"
import { PAGE_SCOPES, pageListQuery, type PageScope } from "../../../lib/search-queries"
import { FollowChip } from "../components/follow-chip"
import "../components/community.css"
import "./pages-page.css"

/** Every page of one scope, read whole: they are few (organizations, circuits, a few dozen creators). */
function useAllPages(scope: PageScope) {
  const query = useInfiniteQuery({ ...pageListQuery(scope, "", 100), staleTime: 5 * 60_000 })
  return { query, items: query.data?.pages.flatMap((page) => page.items) ?? [] }
}

/**
 * The pages to follow, a list of its own at `/pages`: who organizes and the circuits. An address that asks for another
 * list, as the old directory's did, goes to that list.
 */
export function PagesPage() {
  const { text } = useStreamLocale()
  const compact = usePageLayout() === "compact"
  const [params] = useSearchParams()
  if (params.size) {
    const { to, search } = exploreTarget(params)
    return <Navigate to={to} state={search ? { search } : undefined} replace />
  }
  return (
    <StreamShell bar={compact && <PageBar title={text("Trang", "Pages")} />}>
      <StreamHead
        title={text("Trang để theo dõi — AOV Stream", "Pages to follow — AOV Stream")}
        description={text(
          "Các tổ chức, hệ thống giải và nhà sáng tạo Liên Quân Mobile để theo dõi trên AOV Stream.",
          "Arena of Valor organizations, tournament circuits and creators to follow on AOV Stream.",
        )}
      />
      <div className="cp-container">
        <h1 className={compact ? "sr-only" : "fp-name"}>{text("Trang để theo dõi", "Pages to follow")}</h1>
        <PageLists />
      </div>
    </StreamShell>
  )
}

/**
 * The pages by kind, each drawn its own way: organizations on their cover, circuits as their mark. The creators have
 * their own list, which this one points to.
 */
function PageLists() {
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
