import { useState } from "react"
import { Link } from "react-router"
import { useInfiniteQuery } from "@tanstack/react-query"
import { personRoleLabels, type CommunityProfile } from "@aov/community-contracts"
import { InfiniteScroll } from "@aov/ui/components/infinite-scroll"
import { MetaFacts } from "@aov/ui/components/meta-facts"
import { useRevealedRows } from "@aov/ui/hooks/use-revealed-rows"
import { useSignedInAction } from "../../../components/community-signin"
import { followersLabel, personRoleEnglish, regionKey, regionName } from "../../../components/community-ui"
import { OfficialName } from "../../../components/official-name"
import { ProfileMark } from "../../../components/page-mark"
import { RegionMark } from "../../../components/region-mark"
import { StreamIcon } from "../../../components/stream-icon"
import { Tip } from "../../../components/stream-tip"
import { useStreamLocale } from "../../../components/stream-locale"
import { useFollowedIds, useFollowPage } from "../../../lib/community-queries"
import { PAGE_SCOPES, pageListQuery, type PageScope } from "../../../lib/search-queries"
import "./feed-pages.css"

/** Creators shown before the reader asks for more: whole rows of the widest grid. */
const CREATORS = 12

/** Every page of one scope, read whole: they are few (organizations, circuits, a few dozen creators). */
function useAllPages(scope: PageScope) {
  const query = useInfiniteQuery({ ...pageListQuery(scope, "", 100), staleTime: 5 * 60_000 })
  return { query, items: query.data?.pages.flatMap((page) => page.items) ?? [] }
}

/**
 * The pages the feed's posts come from, to follow: who organizes, the circuits, and the creators. Each kind is drawn
 * its own way: organizations on their cover, circuits as their mark, creators as a list narrowed by region.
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
      {creators.items.length > 0 && <Creators pages={creators.items} />}
    </div>
  )
}

/** Follow or stop following; a visitor is asked to sign in first. */
function FollowChip({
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

/** An organization on its own cover, its picture standing on the cover's edge. */
function OrganizationCard({ profile }: { profile: CommunityProfile }) {
  const name = profile.content?.name || profile.code
  const cover = profile.content?.coverUrl || profile.content?.avatarUrl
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

/** The creators, the most first in the reader's region list, narrowed by region and shown a few rows at a time. */
function Creators({ pages }: { pages: CommunityProfile[] }) {
  const { text, languageTag } = useStreamLocale()
  const [region, setRegion] = useState("")
  const counts = new Map<string, number>()
  for (const page of pages) {
    const key = regionKey(page.content?.country)
    if (key) counts.set(key, (counts.get(key) || 0) + 1)
  }
  const regions = [...counts].sort((a, b) => b[1] - a[1])
  const rows = region ? pages.filter((page) => regionKey(page.content?.country) === region) : pages
  const revealed = useRevealedRows(rows, region, CREATORS)
  return (
    <section aria-labelledby="fp-creators">
      <div className="fp-creators-head">
        <h2 id="fp-creators" className="fp-title">
          {text("Nhà sáng tạo", "Creators")} <small>{pages.length.toLocaleString(languageTag)}</small>
        </h2>
        {regions.length > 1 && (
          <div className="hub-pills fp-regions" role="group" aria-label={text("Khu vực", "Region")}>
            <button type="button" aria-pressed={!region} onClick={() => setRegion("")}>
              {text("Tất cả", "All")}
            </button>
            {regions.map(([key, count]) => (
              <button key={key} type="button" aria-pressed={region === key} onClick={() => setRegion(key)}>
                <RegionMark code={key} size={16} />
                {regionName(key, languageTag)}
                <small>{count}</small>
              </button>
            ))}
          </div>
        )}
      </div>
      <ul className="fp-creators">
        {revealed.rows.map((profile) => {
          const name = profile.content?.name || profile.code
          const roles = (profile.content?.personRoles || []).filter((role) => role !== "CREATOR")
          return (
            <li key={profile.id} className="fp-creator">
              <ProfileMark profile={profile} size={44} />
              <span className="fp-creator-text">
                <Link to={`/pages/${profile.code}`}>{name}</Link>
                <MetaFacts
                  oneLine
                  facts={[
                    roles.length > 0 && {
                      key: "roles",
                      value: roles.map((role) => text(personRoleLabels[role], personRoleEnglish[role])).join(", "),
                    },
                    profile.content?.country && {
                      key: "region",
                      icon: <RegionMark code={regionKey(profile.content.country)} size={14} />,
                      value: regionName(profile.content.country, languageTag),
                    },
                  ]}
                />
              </span>
              <FollowChip profile={profile} compact />
            </li>
          )
        })}
      </ul>
      <InfiniteScroll
        query={revealed.loader}
        label={text("Đang tải thêm", "Loading more")}
        retryLabel={text("Tải lại phần tiếp theo", "Load the next part again")}
      />
    </section>
  )
}
