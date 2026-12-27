import { Link } from "react-router"
import {
  isCommunityProfile,
  personRoleLabels,
  profileKindLabels,
  type CommunityProfile,
} from "@aov/community-contracts"
import { MetaFacts } from "@aov/ui/components/meta-facts"
import {
  followersLabel,
  personRoleEnglish,
  profileKindEnglish,
  regionKey,
  regionName,
} from "../../../components/community-ui"
import { OfficialName } from "../../../components/official-name"
import { ProfileMark } from "../../../components/page-mark"
import { RegionMark } from "../../../components/region-mark"
import { StreamIcon } from "../../../components/stream-icon"
import { useStreamLocale } from "../../../components/stream-locale"
import { useFollowPage } from "../../../lib/community-queries"
import { officialOf } from "../../../lib/official"
import { Tip } from "../../../components/stream-tip"
import "./community.css"
import "./profile-card.css"

/**
 * One page in a list: picture, name, what it is and where, and how many follow it. `hideKind` and `hideRegion` leave
 * out what the list around the card already says. `following` is null for signed-out viewers, who see no follow
 * button.
 */
export function ProfileCard({
  profile,
  following,
  hideKind = false,
  hideRegion = false,
}: {
  profile: CommunityProfile
  following: Set<string> | null
  hideKind?: boolean
  hideRegion?: boolean
}) {
  const { text, languageTag } = useStreamLocale()
  const follow = useFollowPage()
  const name = profile.content?.name || profile.code
  const followed = following?.has(profile.id) ?? false
  const community = isCommunityProfile(profile.kind)
  // A person's own role says more than the generic staff label, also in a list of people.
  const roles = (profile.kind === "PERSON" && profile.content?.personRoles) || []
  const what = roles.length
    ? roles.map((role) => text(personRoleLabels[role], personRoleEnglish[role])).join(", ")
    : hideKind
      ? null
      : text(profileKindLabels[profile.kind], profileKindEnglish[profile.kind])
  const where = hideRegion ? null : regionName(profile.content?.country, languageTag)
  return (
    <article className="pg-card">
      <Link className="pg-card-link" to={`/pages/${profile.code}`} aria-label={name} />
      <ProfileMark profile={profile} size={52} />
      <div className="pg-card-body">
        <Tip label={name} cut>
          <strong className="pg-card-name">
            <OfficialName name={name} official={officialOf(profile)} />
          </strong>
        </Tip>
        {(what || where) && (
          <span className="pg-card-meta">
            <MetaFacts
              facts={[
                what && { key: "what", value: what },
                where && {
                  key: "where",
                  icon: <RegionMark code={regionKey(profile.content?.country)} size={16} />,
                  value: where,
                },
              ]}
            />
          </span>
        )}
        {community && profile.followers > 0 && (
          <span className="pg-card-meta">{followersLabel(profile.followers)}</span>
        )}
      </div>
      {community && following && (
        <Tip label={followed ? text("Đang theo dõi", "Following") : text("Theo dõi", "Follow")}>
          <button
            type="button"
            className={followed ? "cp-follow-chip" : "cp-follow-chip cp-follow-primary"}
            aria-pressed={followed}
            aria-label={text(`Theo dõi ${name}`, `Follow ${name}`)}
            disabled={follow.isPending}
            onClick={() => follow.mutate({ pageId: profile.id, following: !followed })}
          >
            <StreamIcon name={followed ? "check" : "plus"} size={14} />
            <span className="cp-follow-label">
              {followed ? text("Đang theo dõi", "Following") : text("Theo dõi", "Follow")}
            </span>
          </button>
        </Tip>
      )}
    </article>
  )
}
