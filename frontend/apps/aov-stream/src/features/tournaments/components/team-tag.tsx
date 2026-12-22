import type { CompetitionView } from "@aov/community-contracts"
import { EntityPageLink } from "../../../components/go-link"
import { StreamImage } from "../../../components/stream-image"
import { Tip } from "../../../components/stream-tip"
import "./team-tag.css"

/**
 * A team as a small tag: its logo and its short name, leading to its page; the full name on hover. A `small` one fits
 * a narrow line, such as a row of a Swiss sheet; a `lost` one names the side that lost and steps back.
 */
export function TeamTag({
  view,
  id,
  small = false,
  lost = false,
}: {
  view: CompetitionView
  id: string
  small?: boolean
  lost?: boolean
}) {
  const team = view.content.teams[id]
  const name = team?.name ?? id
  return (
    <span className="tn-tag" data-size={small ? "small" : undefined} data-lost={lost || undefined}>
      <EntityPageLink kind="TEAM" id={id} name={name} plain>
        <StreamImage src={team?.logoUrl} darkSrc={team?.logoDarkUrl} logo name={name} />
        <Tip label={name} cut>
          <span>{team?.shortName || name}</span>
        </Tip>
      </EntityPageLink>
    </span>
  )
}
