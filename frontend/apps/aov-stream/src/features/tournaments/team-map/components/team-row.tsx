import { StreamImage } from "../../../../components/stream-image"
import { ShortTeamName } from "../../../../components/team-name"
import type { MapTeam } from "../model/team-influence.ts"
import "./team-row.css"

/** The part of its country a team holds in whole hundredths, at least one. */
export const shareHundredths = (share: number) => Math.max(1, Math.round(share * 100))
export const sharePart = (share: number) => `${shareHundredths(share)}%`

/**
 * What a row of a country's list tells of a team: its rank, its mark, its short name and its part of the land.
 */
export function TeamRow({ team }: { team: MapTeam }) {
  return (
    <>
      <span className="tm-rank">{team.rank}</span>
      <StreamImage src={team.logoUrl} darkSrc={team.logoDarkUrl} logo name={team.shortName || team.name} />
      <span className="tm-team">
        <ShortTeamName name={team.name} short={team.short} />
      </span>
      <b>{sharePart(team.share)}</b>
    </>
  )
}
