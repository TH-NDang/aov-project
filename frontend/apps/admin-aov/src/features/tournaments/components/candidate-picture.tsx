import { PlayerPhoto, TeamLogo } from "@/features/esports/components/primitives"
import { initials } from "@/features/esports/model/game-view"
import type { LinkCandidate } from "../model/link-suggestion-model"

/** The photo of a person or the logo of a team a written name may stand for. */
export function CandidatePicture({
  candidate,
  team,
  size = 24,
}: {
  candidate: Pick<LinkCandidate, "id" | "name" | "imageUrl" | "imageDarkUrl">
  team: boolean
  size?: number
}) {
  return team ? (
    <TeamLogo
      team={{
        id: candidate.id,
        name: candidate.name,
        shortName: initials(candidate.name),
        logoUrl: candidate.imageUrl ?? undefined,
        logoDarkUrl: candidate.imageDarkUrl,
      }}
      size={size}
    />
  ) : (
    <PlayerPhoto name={candidate.name} url={candidate.imageUrl ?? undefined} size={size} />
  )
}
