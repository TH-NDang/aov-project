import { StreamImage } from "../../../../components/stream-image"
import { TeamName } from "../../../../components/team-name"
import type { MapTeam } from "../model/team-influence.ts"
import "./team-row.css"

/** The part of its country a team holds in whole hundredths, at least one. */
export const shareHundredths = (share: number) => Math.max(1, Math.round(share * 100))
export const sharePart = (share: number) => `${shareHundredths(share)}%`

/**
 * What a row of a country's list tells of a team: its rank, its mark, its name and its part of the land. `among` are all
 * the teams of the country: a club's women's team often shares its short name, which would not tell the two apart on a
 * phone.
 */
export function TeamRow({ team, among }: { team: MapTeam; among: readonly MapTeam[] }) {
  const shared = among.some(({ id, shortName }) => id !== team.id && shortName === team.shortName)
  return (
    <>
      <span className="tm-rank">{team.rank}</span>
      <StreamImage src={team.logoUrl} darkSrc={team.logoDarkUrl} logo name={team.shortName || team.name} />
      <span className="tm-team">
        <TeamName team={team} bare whole={shared} />
      </span>
      <b>{sharePart(team.share)}</b>
    </>
  )
}
