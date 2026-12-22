import { useStreamLocale } from "../../../components/stream-locale"
import { StreamIcon } from "../../../components/stream-icon"
import { latestSteps, type CareerStint } from "../model/career-model"
import { CareerPath, CareerTeams } from "./career-path"

/** Steps of a career without a team the overview shows. */
const PREVIEW = 3

/** The overview's look at a career: a short one whole, a longer one as the line of its teams or its latest steps. */
export function CareerPreview({
  stints,
  about,
  more,
}: {
  stints: CareerStint[]
  about: string
  /** Opens the whole of it; left out where the overview shows all there is. */
  more?: () => void
}) {
  const { text } = useStreamLocale()
  if (!stints.length) return null
  const teams = stints.filter((stint) => stint.team)
  return (
    <section aria-labelledby="profile-career">
      <div className="tn-heading">
        <h2 id="profile-career">{text("Sự nghiệp", "Career")}</h2>
        {more && (
          <button type="button" onClick={more}>
            {text("Từng giải đã dự", "Every tournament")}
            <StreamIcon name="arrow" size={15} />
          </button>
        )}
      </div>
      {more && teams.length ? (
        <CareerTeams stints={teams} />
      ) : (
        <CareerPath stints={more ? latestSteps(stints, PREVIEW) : stints} about={about} />
      )}
    </section>
  )
}

/** The whole career in its own tab. */
export function CareerTab({ stints, about }: { stints: CareerStint[]; about: string }) {
  const { text } = useStreamLocale()
  return (
    <section aria-label={text("Sự nghiệp", "Career")}>
      <CareerPath stints={stints} about={about} />
    </section>
  )
}
