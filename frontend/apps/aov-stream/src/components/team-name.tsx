import { nameTag } from "../lib/name-tag"
import { TwoLengthName } from "./two-length-name"

/** What a team is called: its whole name, and the short one the scene knows it by where it has one. */
export type NamedTeam = { name: string; shortName?: string | null }

/**
 * A team's name. A wide screen writes the whole name with the short one beside it as a tag, a phone the short one
 * alone, as the scenes of the game and the brackets of the scene write them. Every place that writes a team's name
 * writes it through this, so that no list keeps whole names on a phone.
 *
 * `bare` leaves the tag out where the team is told in passing: around a score, in a bracket, in a sentence or on a small
 * line. `whole` keeps the whole name and its tag on a phone too, for the title of the team's own page or glance, and
 * `fallback` stands for a team nobody knows yet. The source rules catch a team's `.name` written in markup.
 */
export function TeamName({
  team,
  fallback = "",
  whole,
  bare = false,
}: {
  team: NamedTeam | null | undefined
  fallback?: string
  whole?: boolean
  bare?: boolean
}) {
  const name = team?.name || fallback
  return (
    <TwoLengthName
      name={name}
      short={team?.shortName || name}
      tag={bare ? null : nameTag(name, team?.shortName)}
      whole={whole}
    />
  )
}
