import type { ReactNode } from "react"
import { Link } from "react-router"
import { useQuery } from "@tanstack/react-query"
import { StoredPicture } from "../../../components/stored-picture"
import { useStreamLocale } from "../../../components/stream-locale"
import { communityApi } from "../../../lib/community-api"
import { communityKeys } from "../../../lib/community-keys"
import { memberWords } from "../model/team-roster-model"
import type { ProfileMember } from "@aov/community-contracts"
import { HeroLaneIcon } from "@aov/ui/components/hero-marks"
import { MetaFacts } from "@aov/ui/components/meta-facts"
import { StreamIcon } from "../../../components/stream-icon"

/**
 * The teams whose published squads list this person, each with the role and standing recorded there. It reads as a
 * line of the page head, so it takes no room while it loads; `fallback` stands in when no squad lists the person.
 */
export function ProfileTeams({ pageId, fallback }: { pageId: string; fallback?: ReactNode }) {
  const { text } = useStreamLocale()
  const query = useQuery({
    queryKey: communityKeys.pageTeams(pageId),
    queryFn: () => communityApi.pageTeams(pageId),
  })
  if (query.isError)
    return (
      <p className="cp-meta" role="alert">
        {text("Chưa tải được đội tuyển.", "Teams could not be loaded.")}{" "}
        <button type="button" className="cp-text-button" onClick={() => void query.refetch()}>
          {text("Thử lại", "Retry")}
        </button>
      </p>
    )
  if (!query.data) return null
  if (!query.data.length) return fallback
  return (
    <ul className="pf-teams" aria-label={text("Đội tuyển", "Teams")}>
      {query.data.map((team, index) => (
        <li key={`${team.teamPageId}:${index}`}>
          <Link to={`/pages/${team.teamCode}`}>
            {team.teamAvatarUrl && <StoredPicture src={team.teamAvatarUrl} alt="" />}
            {team.teamName}
          </Link>
          <span>
            <MemberFacts member={team.member} />
          </span>
        </li>
      ))}
    </ul>
  )
}

/** A member's role (with the lane's mark when it is coded), standing and captaincy, each apart from the next. */
function MemberFacts({ member }: { member: ProfileMember }) {
  const { text } = useStreamLocale()
  const { role, standing, captain } = memberWords(member, text)
  return (
    <MetaFacts
      facts={[
        role && { key: "role", icon: member.lane ? <HeroLaneIcon lane={member.lane} /> : undefined, value: role },
        standing && { key: "standing", value: standing },
        captain && { key: "captain", icon: <StreamIcon name="flag" size={12} />, tone: "accent", value: captain },
      ]}
    />
  )
}
