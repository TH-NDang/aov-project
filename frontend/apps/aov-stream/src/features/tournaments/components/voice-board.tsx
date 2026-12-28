import { Link } from "react-router"
import { useQuery } from "@tanstack/react-query"
import { personRoleLabels } from "@aov/community-contracts"
import { useDragScroll } from "@aov/ui/hooks/use-drag-scroll"
import { personRoleEnglish } from "../../../components/community-ui"
import { PlayerMark } from "../../../components/player-mark"
import { SlideWay } from "../../../components/slide-way"
import { useStreamLocale } from "../../../components/stream-locale"
import { participantPath } from "../../../lib/participant-model"
import { sceneVoices, type ShownVoice } from "../../../lib/scene-model"
import { competitionSceneQuery } from "../../../lib/tournament-api"
import { useSlideEnds } from "../../../lib/use-slide-ends"
import { useNear } from "./use-near"
import { VOICE_PHOTOS } from "./voice-photos"
import "./voice-board.css"

/**
 * Who casts and hosts the broadcasts, with what each does there: those with a photo as portraits in a row that slides
 * where it is too long, then the others by their mark. It is read once the reader comes near.
 */
export function VoiceBoard() {
  const { text } = useStreamLocale()
  const { place, near } = useNear<HTMLElement>()
  const scene = useQuery({ ...competitionSceneQuery, enabled: near })
  const voices = scene.data && sceneVoices(scene.data.voices)
  if (scene.isError || voices?.length === 0) return null
  return (
    <section className="vb" aria-labelledby="voices" ref={place}>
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
  const portraits = voices.filter(({ id }) => VOICE_PHOTOS[id])
  const others = voices.filter(({ id }) => !VOICE_PHOTOS[id])
  return (
    <>
      <div className="tn-heading" data-flush="">
        <h2 id="voices">{text("Bình luận và dẫn chương trình", "Casters and hosts")}</h2>
        <SlideWay box={ref} ends={ends} />
      </div>
      <ul className="vb-portraits" ref={ref} {...handlers}>
        {portraits.map(({ id, name, role }) => (
          <li key={id}>
            <Link to={participantPath({ kind: "PERSON", id })} draggable={false}>
              <img src={VOICE_PHOTOS[id]} alt="" width={360} height={450} loading="lazy" draggable={false} />
              <b>{name}</b>
              <small>{text(personRoleLabels[role], personRoleEnglish[role])}</small>
            </Link>
          </li>
        ))}
      </ul>
      <ul className="vb-others">
        {others.map(({ id, name, role }) => (
          <li key={id}>
            <Link to={participantPath({ kind: "PERSON", id })}>
              <PlayerMark name={name} size={36} round />
              <b>{name}</b>
              <small>{text(personRoleLabels[role], personRoleEnglish[role])}</small>
            </Link>
          </li>
        ))}
      </ul>
    </>
  )
}
