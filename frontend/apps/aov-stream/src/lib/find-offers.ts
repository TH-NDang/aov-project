import { choices, heroChoices, ROLE_SEATS, withHero, type HeroRole, type Question } from "./finder-model.ts"
import { heroByKey, type FeedHero, type GameFeed } from "./game-feed.ts"
import { playerTeams } from "./found-model.ts"
import { typed } from "./heroes-view.ts"

/** Someone the search of the finder offers, the games that would be left with them asked about, and that question. */
export type FindOffer = {
  key: string
  games: number
  next: Question
  /** Every name the search finds it by, folded as typed. */
  spelled: string[]
  hero?: FeedHero
  /** A hero no game left has picked is offered as banned. */
  banned?: boolean
  /** The team a player played for. */
  teamId?: string
}

/** What the search offers: teams (the opponent once a team is asked about), heroes and players. */
export type FindOffers = { teams: FindOffer[]; heroes: FindOffer[]; players: FindOffer[]; opponent: boolean }

const spell = (...names: (string | null | undefined)[]) => names.flatMap((name) => (name ? [typed(name)] : []))

const byGames = (list: FindOffer[], name: (offer: FindOffer) => string) =>
  list.sort((x, y) => y.games - x.games || name(x).localeCompare(name(y), "vi"))

/**
 * Everyone a reader can ask about next, the one that leaves most games first, heroes picked before heroes banned. A team stands on side A, or against it
 * once side A has one; a hero is picked by side A, or banned where no game left has it picked; a player plays for
 * side A.
 */
export function findOffers(feed: Pick<GameFeed, "view" | "games" | "heroes">, question: Question): FindOffers {
  const { teams, players } = feed.view.content
  const { games } = feed
  const opponent = !!question.team
  const side = opponent ? "opp" : "team"
  const teamOffers = [...choices(games, question, side)]
    .filter(([id]) => id !== question.team && id !== question.opp)
    .map(([id, count]): FindOffer => {
      const team = teams[id]
      return {
        key: id,
        games: count,
        next: { ...question, [side]: id },
        spelled: spell(team?.shortName, team?.name, ...(team?.aliases ?? [])),
      }
    })
  const asked = new Set(
    (["pick", "vs", "ban", "banA", "banB"] as HeroRole[]).flatMap((role) => question[role].map(({ key }) => key)),
  )
  const room = (role: HeroRole) => question[role].length < ROLE_SEATS[role]
  const picked = room("pick") ? heroChoices(games, question, "pick") : new Map<string, number>()
  const banned = room("ban") ? heroChoices(games, question, "ban") : new Map<string, number>()
  const heroOffers = [...new Set([...picked.keys(), ...banned.keys()])].flatMap((key): FindOffer[] => {
    const hero = heroByKey(feed, key)
    if (!hero || asked.has(key)) return []
    const role = picked.has(key) ? "pick" : "ban"
    const count = (role === "pick" ? picked : banned).get(key)!
    return [
      {
        key,
        games: count,
        next: withHero(question, role, hero),
        spelled: spell(hero.name),
        hero,
        banned: role === "ban",
      },
    ]
  })
  const homes = playerTeams(games)
  const playerOffers = [...choices(games, question, "player")]
    .filter(([id]) => id !== question.player)
    .map(([id, count]): FindOffer => {
      const player = players[id]
      return {
        key: id,
        games: count,
        next: { ...question, player: id, mvp: false },
        spelled: spell(player?.nickname, ...(player?.aliases ?? [])),
        teamId: homes.get(id),
      }
    })
  return {
    teams: byGames(teamOffers, ({ key }) => teams[key]?.shortName || teams[key]?.name || ""),
    // Heroes picked come first: a ban is the rarer question, and bans outnumber the picks of any one side.
    heroes: [true, false].flatMap((picks) =>
      byGames(
        heroOffers.filter(({ banned }) => !banned === picks),
        ({ hero }) => hero?.name ?? "",
      ),
    ),
    players: byGames(playerOffers, ({ key }) => players[key]?.nickname ?? ""),
    opponent,
  }
}

/** The offers whose names hold what is typed; nothing typed keeps them all. */
export const offersNamed = (offers: FindOffer[], search: string): FindOffer[] => {
  const sought = typed(search)
  return sought ? offers.filter(({ spelled }) => spelled.some((name) => name.includes(sought))) : offers
}
