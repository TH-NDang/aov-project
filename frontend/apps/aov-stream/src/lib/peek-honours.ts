import type { CompetitionView, TournamentAward } from "@aov/community-contracts"
import { competitionFinalKey, seriesHonour } from "./champion-model.ts"
import { competitionMatches, matchSeriesId } from "./match-model.ts"

/** Lower case without tone marks, so an award's title reads alike in either language. */
const fold = (value: string) => value.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/g, "d")

/**
 * Whether an award, as the organizer titled it, is the Finals MVP: "FMVP", "Finals MVP", "MVP of the Grand Final", or
 * "MVP chung ket" with or without its tone marks. The Thai league lists it as "MVP of Pro League", while the cheque it
 * hands out after the final reads "FMVP of Pro League".
 */
export const namesFinalsMvp = (title: string) =>
  /\bfmvp\b|\bfinals? mvp\b|\bmvp of (?:the )?grand finals?\b|\bmvp of pro league\b|\bmvp (?:tran )?chung ket\b/.test(
    fold(title),
  )

/** The player the final of a competition named its best, its Finals MVP; null until the final has one. */
export function finalsMvp(view: CompetitionView): string | null {
  const key = competitionFinalKey(view)
  const final = key ? competitionMatches([view]).find((entry) => entry.match.key === key) : undefined
  if (!final || seriesHonour(final) !== "FMVP") return null
  const seriesId = matchSeriesId(final)
  return (seriesId && view.content.series[seriesId]?.mvpPlayerId) || null
}

/**
 * The awards of a competition as its organizer listed them, after the Finals MVP its final named where no award is
 * titled so; `title` names that one in the reader's language.
 */
export function competitionAwards(view: CompetitionView, title: string): TournamentAward[] {
  const { tournament, rosters, players } = view.content
  const awards = tournament.awards ?? []
  const best = finalsMvp(view)
  if (!best || awards.some((award) => namesFinalsMvp(award.title))) return awards
  const teamId = rosters.find((row) => row.playerId === best)?.teamId ?? null
  return [{ title, playerId: best, recipientName: players[best]?.nickname || best, teamId }, ...awards]
}

/**
 * An honour of a competition: its Finals MVP, from the best player of its final or from an award titled so, or another
 * award as the organizer listed it. `award` carries its money where the award was recorded with some.
 */
export type Honour = {
  kind: "FMVP" | "AWARD"
  title: string
  playerId: string | null
  name: string
  award: TournamentAward | null
}

/**
 * Whether an award's title is the title of a prize line, or one part of it, as "Team of the season · Mid lane" is of
 * "Team of the season": case and accents aside.
 */
export function underTitle(title: string, line: string) {
  const [own, whole] = [fold(title.trim()), fold(line.trim())]
  return !!whole && (own === whole || (own.startsWith(whole) && /^\s*[·:|(\-–—]/.test(own.slice(whole.length))))
}

/** Whether two names, as people typed them, are the same: case, tone marks and spaces at the ends aside. */
export const sameName = (a?: string | null, b?: string | null) =>
  !!a?.trim() && !!b?.trim() && fold(a.trim()) === fold(b.trim())

/** Whether an award went to a team: by its link, else by its name as the organizer wrote it; null where it names none. */
function awardedTeam(view: CompetitionView, award: TournamentAward, teamId: string | null | undefined) {
  if (award.teamId) return award.teamId === teamId
  if (!award.teamName?.trim()) return null
  const team = teamId ? view.content.teams[teamId] : undefined
  return sameName(award.teamName, team?.name) || sameName(award.teamName, team?.shortName)
}

/**
 * The honours of a competition that went to one player of a team, or to a team and the players of its roster there:
 * the Finals MVP first, then the awards in the organizer's order. An award that links no player goes to the one its
 * team's roster names as it does.
 */
export function honoursOf(
  view: CompetitionView,
  to: { teamId: string } | { playerId: string; teamId?: string | null },
): Honour[] {
  const { tournament, rosters, players } = view.content
  const player = "playerId" in to ? to.playerId : null
  const own = new Set(player ? [player] : rosters.filter((row) => row.teamId === to.teamId).map((row) => row.playerId))
  const named = (award: TournamentAward) => [...own].some((id) => sameName(award.recipientName, players[id]?.nickname))
  const ours = (award: TournamentAward) => {
    if (player)
      return award.playerId ? award.playerId === player : named(award) && awardedTeam(view, award, to.teamId) !== false
    if (award.teamId) return award.teamId === to.teamId
    if (award.playerId) return own.has(award.playerId)
    return awardedTeam(view, award, to.teamId) ?? named(award)
  }
  const awards = (tournament.awards ?? []).filter(ours)
  const best = finalsMvp(view)
  const titled = awards.find((award) => namesFinalsMvp(award.title)) ?? null
  const honours: Honour[] = []
  if (best && own.has(best)) {
    const nickname = players[best]?.nickname
    // The award given for it carries its money, unless it names someone else.
    const same = titled?.playerId ? titled.playerId === best : !nickname || sameName(titled?.recipientName, nickname)
    honours.push({
      kind: "FMVP",
      title: "FMVP",
      playerId: best,
      name: nickname || titled?.recipientName || "",
      award: titled && same ? titled : null,
    })
  } else if (titled)
    honours.push({
      kind: "FMVP",
      title: "FMVP",
      playerId: titled.playerId ?? null,
      name: titled.recipientName,
      award: titled,
    })
  const shown = honours[0]?.award
  for (const award of awards)
    if (award !== shown)
      honours.push({
        kind: "AWARD",
        title: award.title,
        playerId: award.playerId ?? null,
        name: award.recipientName,
        award,
      })
  return honours
}

/** How many matches of a competition named a player their best, a final they were Finals MVP of apart. */
export function playerOfMatches(view: CompetitionView, playerId: string): number {
  const named = Object.values(view.content.series).filter((series) => series.mvpPlayerId === playerId).length
  return finalsMvp(view) === playerId ? named - 1 : named
}
