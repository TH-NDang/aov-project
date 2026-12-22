import type { ComponentProps } from "react"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import {
  isCommunityProfile,
  isIndividualProfile,
  profileKindLabels,
  type CommunityProfile,
} from "@aov/community-contracts"
import { profileKindEnglish } from "../../../components/community-ui"
import { PageHead } from "../../../components/page-head"
import { ProfileMark } from "../../../components/page-mark"
import type { Place } from "../../../components/place-trail"
import type { StageLight } from "../../../components/stage"
import { useStreamLocale } from "../../../components/stream-locale"
import { nameTag } from "../../../lib/name-tag"
import { FEED_PAGES_PATH, PEOPLE_PLACE, profileListPath } from "../../../lib/people-lists"
import "./community.css"

/**
 * The head of a community page, under the list of its kind, lit by its cover or its picture. `mark` replaces the picture,
 * for a player's jersey; `lights` names the logos that light a page whose own picture cannot.
 */
export function ProfileHead({
  profile,
  mark,
  lights,
  up,
  ...head
}: {
  profile: CommunityProfile
  mark?: ComponentProps<typeof PageHead>["mark"]
  lights?: StageLight[]
  up?: Place
} & Omit<
  ComponentProps<typeof PageHead>,
  "tint" | "lights" | "coverUrl" | "mark" | "smallMark" | "live" | "official" | "title" | "tag" | "up"
>) {
  const { text } = useStreamLocale()
  const listed = profileListPath(profile)
  const underFeed = listed === FEED_PAGES_PATH
  const list = PEOPLE_PLACE.find((entry) => entry.path === listed)
  const compact = usePageLayout() === "compact"
  const { name, shortName, avatarUrl, coverUrl } = profile.content!
  const own: StageLight[] = coverUrl
    ? [{ src: coverUrl, at: "center" }]
    : isIndividualProfile(profile.kind)
      ? []
      : [{ src: avatarUrl, at: "left" }]
  return (
    <PageHead
      {...head}
      up={
        up ?? {
          to: listed,
          name: underFeed
            ? text("Trang", "Pages")
            : list
              ? text(...list.name)
              : text(profileKindLabels[profile.kind], profileKindEnglish[profile.kind]),
        }
      }
      title={name}
      tag={profile.kind === "TEAM" ? nameTag(name, shortName) : null}
      smallMark={<ProfileMark profile={profile} size={28} />}
      tint={name}
      lights={lights ?? own}
      coverUrl={coverUrl}
      mark={mark || <ProfileMark profile={profile} size={compact ? 76 : 104} />}
      live={!!profile.live}
      official={profile.represented && isCommunityProfile(profile.kind)}
    />
  )
}
