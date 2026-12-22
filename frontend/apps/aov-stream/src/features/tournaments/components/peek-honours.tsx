import type { ReactNode } from "react"
import type { CompetitionView, RosterMembershipContent } from "@aov/community-contracts"
import { placeSpan } from "@aov/community-contracts/prize-lines"
import { LocalMoney } from "@aov/ui/components/local-money"
import { RankBadge, medalOf } from "@aov/ui/components/rank-badge"
import type { MoneyInput } from "@aov/ui/lib/currency"
import { HonourBadge } from "../../../components/mvp-badge"
import { StreamIcon } from "../../../components/stream-icon"
import { useStreamLocale } from "../../../components/stream-locale"
import { teamPlace } from "../../../lib/participant-model"
import { honoursOf, playerOfMatches, sameName, type Honour } from "../../../lib/peek-honours"
import { awardShare, teamPrize } from "../../../lib/prize-model"
import "./peek-honours.css"

/** An amount of a competition's money, in the reader's currency where a rate is known, as its awards show money. */
function Money({ view, amounts }: { view: CompetitionView; amounts: MoneyInput[] }) {
  const { languageTag } = useStreamLocale()
  const { tournament } = view.content
  return (
    <LocalMoney
      className="tn-peek-honours-money"
      amounts={amounts}
      on={tournament.endsOn ?? tournament.startsOn}
      locale={languageTag}
      compact
    />
  )
}

/**
 * The money of an honour: as its award was recorded, in dollars and in the competition's own currency, else as the
 * announced lines pay an award of its title.
 */
function AwardMoney({ view, honour }: { view: CompetitionView; honour: Honour }) {
  const { award } = honour
  if (award && (award.prizeUsd != null || award.prizeLocal != null))
    return (
      <Money
        view={view}
        amounts={[
          { amount: award.prizeUsd, currency: "USD" },
          { amount: award.prizeLocal, currency: view.content.tournament.localCurrency },
        ]}
      />
    )
  const share = awardShare(view, honour.kind === "FMVP" ? "FMVP" : honour.title)
  return share == null ? null : (
    <Money view={view} amounts={[{ amount: share, currency: view.content.plan.currency }]} />
  )
}

/** A place as its words: champion, runner-up, or the place or places it shares. */
function placeWords(place: string, text: (vi: string, en: string) => string) {
  if (place === "1") return text("Vô địch", "Champion")
  if (place === "2") return text("Á quân", "Runner-up")
  const span = placeSpan(place)
  if (span && span[0] !== span[1]) return text(`Hạng ${span[0]}–${span[1]}`, `Places ${span[0]}–${span[1]}`)
  return text(`Hạng ${span?.[0] ?? place}`, `Place ${span?.[0] ?? place}`)
}

/** One honour: its mark, what it is, and its money where it came with some. */
function Line({
  kind,
  mark,
  children,
  money,
}: {
  kind: string
  mark: ReactNode
  children: ReactNode
  money?: ReactNode
}) {
  return (
    <li data-kind={kind}>
      <span className="tn-peek-honours-mark">{mark}</span>
      <span className="tn-peek-honours-what">{children}</span>
      {money}
    </li>
  )
}

/**
 * What a team took from a competition: its prize money by its place and its matches, its player who was the final's
 * best, and the awards that went to it or to its players, each with its money where the organizer gave some.
 */
export function TeamHonours({ view, teamId }: { view: CompetitionView; teamId: string }) {
  const { text } = useStreamLocale()
  const prize = teamPrize(view, teamId)
  const honours = honoursOf(view, { teamId })
  if (prize == null && !honours.length) return null
  const team = view.content.teams[teamId]
  // An award to the team itself needs no name on its own card; one to a player says whose it is.
  const whose = (name: string) => (sameName(name, team?.name) || sameName(name, team?.shortName) ? "" : name.trim())
  return (
    <ul className="tn-peek-honours" aria-label={text("Thành tích ở giải", "Honours at the competition")}>
      {prize != null && (
        <Line
          kind="PRIZE"
          mark={<StreamIcon name="coins" size={15} />}
          money={<Money view={view} amounts={[{ amount: prize, currency: view.content.plan.currency }]} />}
        >
          {text("Tiền thưởng", "Prize money")}
        </Line>
      )}
      {honours.map((honour, index) => {
        const who = whose(honour.name)
        return (
          <Line
            key={index}
            kind={honour.kind}
            mark={honour.kind === "FMVP" ? <HonourBadge honour="FMVP" /> : <StreamIcon name="star" size={14} />}
            money={<AwardMoney view={view} honour={honour} />}
          >
            {honour.kind === "AWARD" && honour.title}
            {honour.kind === "AWARD" && who && ": "}
            {who && <b>{who}</b>}
          </Line>
        )
      })}
    </ul>
  )
}

/**
 * What a player took from a competition: Finals MVP, the matches they were the best player of, the place of their team,
 * and the awards that went to them, each with its money where the organizer gave some.
 */
export function PlayerHonours({ view, row }: { view: CompetitionView; row: RosterMembershipContent }) {
  const { text, languageTag } = useStreamLocale()
  const honours = honoursOf(view, { playerId: row.playerId, teamId: row.teamId })
  const matches = playerOfMatches(view, row.playerId)
  const place = teamPlace(view, row.teamId)
  const team = view.content.teams[row.teamId]
  const teamName = team?.shortName || team?.name || ""
  if (!honours.length && !matches && !place) return null
  const count = matches.toLocaleString(languageTag)
  return (
    <ul className="tn-peek-honours" aria-label={text("Thành tích ở giải", "Honours at the competition")}>
      {honours
        .filter((honour) => honour.kind === "FMVP")
        .map((honour, index) => (
          <Line
            key={index}
            kind="FMVP"
            mark={<HonourBadge honour="FMVP" />}
            money={<AwardMoney view={view} honour={honour} />}
          >
            {text("MVP chung kết", "Finals MVP")}
          </Line>
        ))}
      {matches > 0 && (
        <Line kind="POTM" mark={<HonourBadge honour="POTM" />}>
          {text(`${count} trận`, `${count} ${matches === 1 ? "match" : "matches"}`)}
        </Line>
      )}
      {place && (
        <Line
          kind="PLACE"
          mark={medalOf(place) ? <RankBadge place={place} size={20} /> : <StreamIcon name="trophy" size={14} />}
        >
          {teamName
            ? text(`${placeWords(place, text)} cùng ${teamName}`, `${placeWords(place, text)} with ${teamName}`)
            : placeWords(place, text)}
        </Line>
      )}
      {honours
        .filter((honour) => honour.kind === "AWARD")
        .map((honour, index) => (
          <Line
            key={index}
            kind="AWARD"
            mark={<StreamIcon name="star" size={14} />}
            money={<AwardMoney view={view} honour={honour} />}
          >
            {honour.title}
          </Line>
        ))}
    </ul>
  )
}
