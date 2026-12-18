import { unbroken } from "../lib/tournament-model"
import "./team-name.css"

/** What a team is called: its whole name, and the short one the scene knows it by where it has one. */
export type NamedTeam = { name: string; shortName?: string | null }

/**
 * A team's name with a longer form for wide screens and a shorter one for phones, where the two differ: a phone reads
 * teams by their short names, as the scenes of the game and the brackets of the scene write them. Every place that
 * writes a team's name writes it through this, given the team itself, so that no list keeps whole names on a phone;
 * `fallback` stands for a team nobody knows yet, and `whole` keeps the whole name on a phone too, for the title of the
 * team's own page or glance. The source rules catch a team's `.name` written in markup.
 */
export function TeamName(
  props: { wide: string; compact: string } | { team: NamedTeam | null | undefined; fallback?: string; whole?: boolean },
) {
  const [wide, compact] =
    "team" in props
      ? [
          props.team?.name || props.fallback || "",
          (!props.whole && props.team?.shortName) || props.team?.name || props.fallback || "",
        ]
      : [props.wide, props.compact]
  if (wide === compact) return <>{unbroken(wide)}</>
  return (
    <>
      <span className="team-name-wide">{unbroken(wide)}</span>
      <span className="team-name-compact">{unbroken(compact)}</span>
    </>
  )
}
