import type { CompetitionView } from "@aov/community-contracts"
import { StreamIcon } from "../../../components/stream-icon"
import { useStreamLocale } from "../../../components/stream-locale"
import { TitleShelf } from "../../../components/title-shelf"
import { awardKinds } from "../model/award-kinds"
import { honourTally, isTitle, type AchievementGroup } from "../model/profile-records-model"
import { AwardChips, AwardList } from "./award-list"
import { HonourTally } from "./honour-tally"
import { AchievementRows } from "./profile-records"

/** Places the overview lists where no title stands on the shelf. */
const PREVIEW = 3

const placed = (group: AchievementGroup) => group.ranks.length > 0

/**
 * What a page won, for its overview: how many of each medal and of awards, the titles on their shelf, and the kinds of
 * award. The other places are listed only where there is no title to show, or no tab that has them all.
 */
export function HonoursPreview({
  achievements,
  views,
  name,
  crest,
  teams,
  more,
}: {
  achievements: AchievementGroup[]
  /** The published competitions the achievements were read from. */
  views: CompetitionView[]
  name: string
  /** The logo the titles are lit by: a team's own, or the one a player plays for. */
  crest: { logoUrl?: string | null; logoDarkUrl?: string | null }
  /** Says which team won each title, for someone who won them with several. */
  teams: boolean
  /** Opens the whole record; left out where the overview shows all there is. */
  more?: () => void
}) {
  const { text } = useStreamLocale()
  if (!achievements.length) return null
  const titles = achievements.filter(isTitle)
  const others = achievements.filter((group) => placed(group) && !isTitle(group))
  return (
    <section className="pf-honours" aria-labelledby="profile-achievements">
      <div className="tn-heading" data-flush="">
        <h2 id="profile-achievements">{text("Thành tích", "Achievements")}</h2>
        {more && (
          <button type="button" onClick={more}>
            {text("Tất cả thành tích", "All achievements")}
            <StreamIcon name="arrow" size={15} />
          </button>
        )}
      </div>
      <HonourTally {...honourTally(achievements)} />
      {titles.length > 0 && <TitleShelf titles={titles} views={views} teams={teams} name={name} {...crest} />}
      {others.length > 0 && (!titles.length || !more) && <AchievementRows groups={others.slice(0, PREVIEW)} />}
      <AwardChips kinds={awardKinds(achievements)} />
    </section>
  )
}

/** The whole record in its own tab: the tally, every place taken, then the individual awards by kind. */
export function HonoursTab({ achievements }: { achievements: AchievementGroup[] }) {
  const { text } = useStreamLocale()
  const places = achievements.filter(placed)
  const kinds = awardKinds(achievements)
  return (
    <>
      <HonourTally {...honourTally(achievements)} />
      {places.length > 0 && (
        <section aria-labelledby="profile-places">
          <div className="tn-heading">
            <h2 id="profile-places">
              {text("Thứ hạng", "Places")} <small>{text(`${places.length} giải`, `${places.length} events`)}</small>
            </h2>
          </div>
          <AchievementRows groups={places} />
        </section>
      )}
      {kinds.length > 0 && (
        <section aria-labelledby="profile-awards">
          <div className="tn-heading">
            <h2 id="profile-awards">{text("Giải cá nhân", "Individual awards")}</h2>
          </div>
          <AwardList kinds={kinds} />
        </section>
      )}
    </>
  )
}
