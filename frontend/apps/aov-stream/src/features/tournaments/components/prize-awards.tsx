import type { CompetitionView, Lane } from "@aov/community-contracts"
import { HeroLaneIcon } from "@aov/ui/components/hero-marks"
import { EntityPageLink, EntityPicture } from "../../../components/go-link"
import { HonourBadge } from "../../../components/mvp-badge"
import { StreamImage } from "../../../components/stream-image"
import { useStreamLocale } from "../../../components/stream-locale"
import { Tip } from "../../../components/stream-tip"
import { awardTeam } from "../../../lib/crew-model"
import { laneName } from "../../../lib/feed-words"
import type { AwardPlace } from "../../../lib/award-board"
import type { PrizeAward } from "../../../lib/prize-awards"
import { prizeMoney, prizeShort, type PrizePlace } from "../../../lib/prize-model"
import { LANES } from "../../../lib/tournament-model"
import "./prize-awards.css"

/** An award's mark: the FMVP plate for the Finals MVP, else its title as the organizer wrote it. */
export function AwardMark({ award }: { award: PrizeAward }) {
  return (
    <span className="tn-prize-honour-mark">
      {award.finals ? <HonourBadge honour="FMVP" /> : <span>{award.title}</span>}
    </span>
  )
}

/** What an award pays each holder, short, its tip giving it whole and saying it is for each one where it has seats. */
export function AwardPays({ view, award }: { view: CompetitionView; award: PrizeAward }) {
  const { text, languageTag } = useStreamLocale()
  const money = prizeMoney(award.pays, view.content.plan.currency, languageTag)
  return (
    <span className="tn-prize-honour-pays">
      <Tip label={award.seats > 1 ? text(`${money} mỗi người`, `${money} each`) : money}>
        <b>{prizeShort(award.pays, languageTag)}</b>
      </Tip>
    </span>
  )
}

/** One seat of an award: its holder's photo, else their team's logo, and name; an empty frame while nobody holds it. */
function Seat({
  view,
  holder,
  lane,
}: {
  view: CompetitionView
  holder: AwardPlace | null
  /** The lane of a line-up's seat, drawn over it. */
  lane?: Lane
}) {
  const { text } = useStreamLocale()
  const head = lane && (
    <Tip label={laneName(lane, text)}>
      <span className="tn-prize-honour-lane">
        <HeroLaneIcon lane={lane} size={16} />
      </span>
    </Tip>
  )
  if (!holder)
    return (
      <li className="tn-prize-honour-seat" data-open="">
        {head}
        <i aria-hidden="true" />
        <span className="sr-only">{text("Chờ xác định", "To be decided")}</span>
      </li>
    )
  const { award } = holder
  const { teams, players } = view.content
  const team = awardTeam(award, teams)
  const logo = team?.id ? teams[team.id] : undefined
  const photo = award.playerId ? players[award.playerId]?.photoUrl : undefined
  return (
    <li className="tn-prize-honour-seat">
      {head}
      <EntityPicture kind="PLAYER" id={award.playerId}>
        {photo ? (
          <StreamImage src={photo} name={award.recipientName} />
        ) : (
          <StreamImage src={logo?.logoUrl} darkSrc={logo?.logoDarkUrl} logo name={award.recipientName} />
        )}
      </EntityPicture>
      <Tip label={award.recipientName} line={team?.name}>
        <span className="tn-prize-honour-name">
          {award.playerId ? (
            <EntityPageLink kind="PLAYER" id={award.playerId} name={award.recipientName} plain />
          ) : (
            award.recipientName
          )}
        </span>
      </Tip>
    </li>
  )
}

/**
 * The seats of an award: a line-up's one a lane, in lane order, each under its lane; any other award's one a holder,
 * one before anybody holds it.
 */
export function AwardSeats({ view, award }: { view: CompetitionView; award: PrizeAward }) {
  if (award.lineup) {
    const left = award.holders.filter((holder) => !holder.lane)
    return (
      <ul className="tn-prize-honour-seats" data-lineup="">
        {LANES.map((lane) => (
          <Seat
            key={lane}
            view={view}
            lane={lane}
            holder={award.holders.find((holder) => holder.lane === lane) ?? left.shift() ?? null}
          />
        ))}
      </ul>
    )
  }
  return (
    <ul className="tn-prize-honour-seats">
      {Array.from({ length: award.seats }, (_, index) => (
        <Seat key={index} view={view} holder={award.holders[index] ?? null} />
      ))}
    </ul>
  )
}

/**
 * The seats of a place in the prize lists: each team that holds it by its logo, and by
 * its short name where the place has no more than `named` seats; each seat still open as an empty frame.
 */
export function TeamSeats({ view, place, named = 2 }: { view: CompetitionView; place: PrizePlace; named?: number }) {
  const { text } = useStreamLocale()
  const names = place.teams.length + place.open <= named
  return (
    <ul className="tn-prize-honour-seats" data-teams="" data-named={names || undefined}>
      {place.teams.map((team) => {
        const content = view.content.teams[team.teamId]
        const name = content?.name ?? team.teamId
        return (
          <li key={team.teamId} className="tn-prize-honour-seat">
            <Tip label={name}>
              <EntityPageLink kind="TEAM" id={team.teamId} name={name} plain>
                <StreamImage src={content?.logoUrl} darkSrc={content?.logoDarkUrl} logo name={name} />
                {names && <span className="tn-prize-honour-name">{content?.shortName || name}</span>}
              </EntityPageLink>
            </Tip>
          </li>
        )
      })}
      {Array.from({ length: place.open }, (_, index) => (
        <li key={`open-${index}`} className="tn-prize-honour-seat" data-open="">
          <i aria-hidden="true" />
          <span className="sr-only">{text("Chờ xác định", "To be decided")}</span>
        </li>
      ))}
    </ul>
  )
}
