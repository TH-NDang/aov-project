import { Link } from "react-router"
import { useQueries, useQuery } from "@tanstack/react-query"
import { personRoleLabels } from "@aov/community-contracts"
import { useDragScroll } from "@aov/ui/hooks/use-drag-scroll"
import { personRoleEnglish } from "../../../components/community-ui"
import { PlayerMark } from "../../../components/player-mark"
import { RegionMark } from "../../../components/region-mark"
import { SlideWay } from "../../../components/slide-way"
import { useStreamLocale } from "../../../components/stream-locale"
import { Tip } from "../../../components/stream-tip"
import { pageByIdQuery } from "../../../lib/community-queries"
import { competitionRegionName } from "../../../lib/competition-filters"
import { participantPath } from "../../../lib/participant-model"
import { pageVoice, sceneVoices, voicesByRegion, type ShownVoice } from "../../../lib/scene-model"
import { competitionSceneQuery } from "../../../lib/tournament-api"
import { useSlideEnds } from "../../../lib/use-slide-ends"
import { useNear } from "./use-near"
import { VOICE_PHOTOS } from "./voice-photos"
import "./voice-board.css"

/**
 * Who casts and hosts the broadcasts, with where and what each does there: those with a photo as portraits in a row
 * that slides where it is too long, then the others by their mark, region by region. It is read once the reader comes
 * near.
 */
export function VoiceBoard() {
  const { text } = useStreamLocale()
  const { place, near } = useNear<HTMLElement>()
  const scene = useQuery({ ...competitionSceneQuery, enabled: near })
  const heard = scene.data && sceneVoices(scene.data.voices)
  // Someone with a portrait may have done no broadcast of the last year: their own page then says who they are.
  const away = heard ? Object.keys(VOICE_PHOTOS).filter((id) => !heard.some((voice) => voice.id === id)) : []
  const pages = useQueries({ queries: away.map(pageByIdQuery) })
  const voices = heard && [...heard, ...pages.flatMap(({ data }) => (data && pageVoice(data)) || [])]
  if (scene.isError || voices?.length === 0) return null
  return (
    <section className="voices-board" aria-labelledby="voices" ref={place}>
      {voices ? (
        <Voices voices={voices} />
      ) : (
        <div className="tn-heading" data-flush="">
          <h2 id="voices">{text("Bình luận và dẫn chương trình", "Casters and hosts")}</h2>
        </div>
      )}
    </section>
  )
}

function Voices({ voices }: { voices: readonly ShownVoice[] }) {
  const { text } = useStreamLocale()
  const { ref, handlers } = useDragScroll<HTMLUListElement>("horizontal")
  const ends = useSlideEnds(ref)
  const ordered = voicesByRegion(voices)
  const portraits = ordered.filter(({ id }) => VOICE_PHOTOS[id])
  const others = ordered.filter(({ id }) => !VOICE_PHOTOS[id])
  return (
    <>
      <div className="tn-heading" data-flush="">
        <h2 id="voices">{text("Bình luận và dẫn chương trình", "Casters and hosts")}</h2>
        <SlideWay box={ref} ends={ends} />
      </div>
      <ul className="voices-portraits" ref={ref} {...handlers}>
        {portraits.map((voice) => (
          <li key={voice.id}>
            <Link to={participantPath({ kind: "PERSON", id: voice.id })} draggable={false}>
              <img src={VOICE_PHOTOS[voice.id]} alt="" width={360} height={450} loading="lazy" draggable={false} />
              <VoiceWords voice={voice} />
            </Link>
          </li>
        ))}
      </ul>
      <ul className="voices-others">
        {others.map((voice) => (
          <li key={voice.id}>
            <Link to={participantPath({ kind: "PERSON", id: voice.id })}>
              <PlayerMark name={voice.name} size={36} round />
              <VoiceWords voice={voice} />
            </Link>
          </li>
        ))}
      </ul>
    </>
  )
}

/** Their name with the flag of the region whose broadcasts they do, over what they do there. */
function VoiceWords({ voice: { name, region, role } }: { voice: ShownVoice }) {
  const { text, languageTag } = useStreamLocale()
  const place = region && competitionRegionName(region, languageTag)
  return (
    <>
      <span className="voices-name">
        <b>{name}</b>
        {place && (
          <Tip label={place}>
            <span className="voices-flag" role="img" aria-label={place}>
              <RegionMark code={region} size={16} />
            </span>
          </Tip>
        )}
      </span>
      <small>{text(personRoleLabels[role], personRoleEnglish[role])}</small>
    </>
  )
}
