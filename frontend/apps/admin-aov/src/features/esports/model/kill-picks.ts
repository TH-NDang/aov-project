import type { Side } from "@aov/community-contracts"
import { otherSide, seatSide, type SeatKey } from "./timeline"

/** Who a kill names: the one who took it, the one who fell and the killer's teammates who helped. */
export type KillPicks = { killer?: SeatKey; victim?: SeatKey; assists: SeatKey[] }
export type KillRole = "killer" | "victim" | "assist"

/** The team the kill counts for: the killer's, else the victim's opponents; null while neither is chosen. */
export const scoringSide = ({ killer, victim }: KillPicks): Side | null =>
  killer ? seatSide(killer) : victim ? otherSide(seatSide(victim)) : null

const chosen = (picks: KillPicks, role: KillRole, seat: SeatKey) =>
  role === "killer" ? picks.killer === seat : role === "victim" ? picks.victim === seat : picks.assists.includes(seat)

/**
 * Whether a row takes a seat. The first face chosen settles the sides: kills and assists stay with the scoring team
 * and the fallen are its opponents. A face already chosen can always be let go.
 */
export function canPick(picks: KillPicks, role: KillRole, seat: SeatKey): boolean {
  if (chosen(picks, role, seat)) return true
  const scoring = scoringSide(picks)
  if (!scoring) return role !== "assist"
  const side = seatSide(seat)
  if (role === "victim") return side !== scoring
  return side === scoring && seat !== picks.killer
}

/**
 * A press on a face of a row: it takes the seat or lets it go. Another killer of the same team keeps the assists, minus
 * the new killer; letting go of both killer and victim frees the sides and clears the assists.
 */
export function pickKill(picks: KillPicks, role: KillRole, seat: SeatKey): KillPicks {
  const { killer, victim, assists } = picks
  if (!canPick(picks, role, seat)) return { killer, victim, assists }
  const letGo = chosen(picks, role, seat)
  if (role === "assist")
    return { killer, victim, assists: letGo ? assists.filter((entry) => entry !== seat) : [...assists, seat] }
  const next: KillPicks =
    role === "killer"
      ? { killer: letGo ? undefined : seat, victim, assists: assists.filter((entry) => entry !== seat) }
      : { killer, victim: letGo ? undefined : seat, assists }
  return next.killer || next.victim ? next : { ...next, assists: [] }
}
