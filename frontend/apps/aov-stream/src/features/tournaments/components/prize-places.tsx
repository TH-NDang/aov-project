import {
  onwardFromPlace,
  onwardOfTeam,
  type CompetitionView,
  type QualificationCompetition,
} from "@aov/community-contracts"
import type { TeamMoney } from "@aov/community-contracts/prize-money"
import { medalOf, RankBadge } from "@aov/ui/components/rank-badge"
import { FoldButton } from "../../../components/fold-button"
import { EntityPageLink } from "../../../components/go-link"
import { StreamImage } from "../../../components/stream-image"
import { useStreamLocale } from "../../../components/stream-locale"
import { prizeMoney, prizeShort, tableName, type PrizeBoard, type PrizePlace } from "../../../lib/prize-model"
import { useFold } from "../../../lib/use-fold"
import { QualificationName } from "./qualification-links"
import "./prize-places.css"
import { MetaCount } from "@aov/ui/components/meta-facts"
import { Tip } from "../../../components/stream-tip"

/** Teams shown before the rest unfold; the seats of places still to settle always show. */
const TEAMS = 12

/** A place and the teams that hold it, or, without a place, the teams that hold none yet. */
type Group = { place: PrizePlace | null; teams: TeamMoney[]; open: number }

/** A team of a group, by the group's index. */
type Line = { group: number; team: TeamMoney }

/** The later competitions a place leads to: those that took its teams, or, before they named any, those whose berths take it. */
export function onwardOf(view: CompetitionView, place: PrizePlace): QualificationCompetition[] {
  const found = new Map<string, QualificationCompetition>()
  for (const team of place.teams)
    for (const { onward } of onwardOfTeam(view.qualification, team.teamId))
      found.set(onward.competition.id, onward.competition)
  if (!found.size)
    for (const { onward } of onwardFromPlace(view.qualification, place.first))
      found.set(onward.competition.id, onward.competition)
  return [...found.values()]
}

/** A place: a medal for one of the first three, its number below them, and a pill in its metal for a shared one. */
function PlaceMark({ place }: { place: PrizePlace }) {
  const { text } = useStreamLocale()
  return (
    <span className="tn-prize-mark">
      <span className="sr-only">{text("Hạng", "Place")} </span>
      {place.place.includes("–") ? (
        <span className="tn-prize-span" data-medal={medalOf(place.first) ?? undefined}>
          {place.place}
        </span>
      ) : (
        <RankBadge place={place.place} size={32} />
      )}
    </span>
  )
}

/**
 * A team of a place: its name, its record while it holds no place, what its matches paid and its whole money. Where
 * more than one table pays by match, what each paid shows on hover.
 */
function Holder({
  view,
  team,
  record,
  tables,
}: {
  view: CompetitionView
  team: TeamMoney
  record: boolean
  /** The tables that pay by match; none where the rules pay by place alone. */
  tables: PrizeBoard["ledger"]["tables"]
}) {
  const { text, languageTag } = useStreamLocale()
  const content = view.content.teams[team.teamId]
  const name = content?.name ?? team.teamId
  const byMatch = team.byTable.reduce((sum, value) => sum + value, 0)
  const from =
    tables.length > 1
      ? tables
          .map(
            (table, index) =>
              `${tableName(table, view.content.plan, text)}: ${prizeShort(team.byTable[index] ?? 0, languageTag)}`,
          )
          .join("\n")
      : undefined
  return (
    <li className="tn-prize-holder">
      <span className="tn-prize-who">
        <EntityPageLink kind="TEAM" id={team.teamId} name={name} plain>
          <StreamImage src={content?.logoUrl} darkSrc={content?.logoDarkUrl} logo name={name} />
          <span className="tn-prize-full">{name}</span>
          <span className="tn-prize-short">{content?.shortName || name}</span>
        </EntityPageLink>
        {record && team.won + team.lost > 0 && (
          <small>
            <span className="sr-only">{text("thắng – thua", "won – lost")} </span>
            {team.won}–{team.lost}
          </small>
        )}
      </span>
      {tables.length > 0 && (
        <Tip label={from}>
          <span className="tn-prize-match">
            <span className="tn-prize-cue">{text("Theo trận", "By match")} </span>
            {byMatch ? prizeShort(byMatch, languageTag) : "0"}
          </span>
        </Tip>
      )}
      <b className="tn-prize-total">
        <span className="sr-only">{text("Tổng", "Total")} </span>
        {prizeMoney(team.total, view.content.plan.currency, languageTag)}
      </b>
    </li>
  )
}

/**
 * What a place pays, for one team, or a dash for a place without a place prize. The short sum alone: its tip gives it
 * whole, and says it is for each team where the place is shared.
 */
function PlacePays({ place, pays, currency }: { place: PrizePlace; pays: boolean; currency: string }) {
  const { text, languageTag } = useStreamLocale()
  if (!pays) return null
  const money = prizeMoney(place.pays, currency, languageTag)
  return (
    <span className="tn-prize-pays" data-none={place.pays > 0 ? undefined : true}>
      {place.pays > 0 ? (
        <Tip label={place.teams.length + place.open > 1 ? text(`${money} mỗi đội`, `${money} each`) : money}>
          <b>{prizeShort(place.pays, languageTag)}</b>
        </Tip>
      ) : (
        <>
          <span aria-hidden="true">—</span>
          <span className="sr-only">{text("Không thưởng hạng", "No place prize")}</span>
        </>
      )}
    </span>
  )
}

/** The later competitions a place leads to, by their short names; `inline` at the end of a row of the prize lists. */
export function PlaceGoes({ targets, inline = false }: { targets: QualificationCompetition[]; inline?: boolean }) {
  const { text } = useStreamLocale()
  if (!targets.length) return null
  return (
    <span className="tn-prize-goes" data-inline={inline || undefined}>
      <span className="sr-only">{text("Đi tiếp", "Goes on to")} </span>
      {targets.map((competition) => (
        <span key={competition.id}>
          <QualificationName competition={competition} form="short" />
        </span>
      ))}
    </span>
  )
}

/**
 * The prize money by place as a table, as the rules pay it: each place with what it pays and the teams that hold it, filled in as
 * soon as a team's place is settled, the seats still open marked as such; then, while it runs, the teams without a
 * place yet by what their matches have paid them. The first three places stand on their metal. The table of rules that
 * pay by match, once any team has some; places alone stand in the lists of `prize-lists.tsx`.
 */
export function PrizePlaces({ view, board }: { view: CompetitionView; board: PrizeBoard }) {
  const { text } = useStreamLocale()
  const groups: Group[] = [
    ...board.places.map((place) => ({ place, teams: place.teams, open: place.open })),
    ...(board.unplaced.length ? [{ place: null, teams: board.unplaced, open: 0 }] : []),
  ]
  const lines: Line[] = groups.flatMap((group, index) => group.teams.map((team) => ({ group: index, team })))
  const fold = useFold(lines, TEAMS, "prizes")
  // Folded, the table stops at the group of the last team shown, and that group at that team.
  const cut = fold.whole ? null : fold.rows.at(-1)
  const pays = board.places.some((place) => place.pays > 0)
  const match = board.ledger.tables.length > 0
  const onward = board.places.map((place) => onwardOf(view, place))
  const goes = onward.some((targets) => targets.length > 0)

  return (
    <div className="tn-prize-board">
      <ol className="tn-prize-places" aria-label={text("Tiền thưởng theo hạng", "Prize money by place")}>
        <li className="tn-prize-places-top" aria-hidden="true">
          <span data-col="place">{text("Hạng", "Place")}</span>
          {pays && <span data-col="pays">{text("Thưởng hạng", "Place prize")}</span>}
          <span data-col="team">{text("Đội", "Team")}</span>
          {match && <span data-col="match">{text("Theo trận", "By match")}</span>}
          <span data-col="total">{text("Tổng", "Total")}</span>
          {goes && <span data-col="onward">{text("Đi tiếp", "Goes on to")}</span>}
        </li>
        {groups.map((group, index) => {
          if (cut && index > cut.group) return null
          const shown = cut?.group === index ? fold.rows.filter((line) => line.group === index) : null
          const teams = shown ? shown.map((line) => line.team) : group.teams
          const open = teams.length < group.teams.length ? 0 : group.open
          const { place } = group
          const targets = place ? onward[index]! : []
          return (
            <li
              key={place?.place ?? "unplaced"}
              className="tn-prize-place"
              data-medal={(place && medalOf(place.first)) || undefined}
              data-unplaced={place ? undefined : true}
            >
              {place ? (
                <>
                  <PlaceMark place={place} />
                  <PlacePays place={place} pays={pays} currency={view.content.plan.currency} />
                </>
              ) : (
                <span className="tn-prize-unplaced">{text("Chưa xếp hạng", "Not placed yet")}</span>
              )}
              <ul className="tn-prize-holders">
                {teams.map((team) => (
                  <Holder key={team.teamId} view={view} team={team} record={!place} tables={board.ledger.tables} />
                ))}
                {open > 0 && (
                  <li className="tn-prize-open">
                    <i aria-hidden="true" />
                    <span>
                      {text("Chờ xác định", "To be decided")}
                      {open > 1 && <MetaCount value={text(`${open} đội`, `${open} teams`)} />}
                    </span>
                  </li>
                )}
              </ul>
              <PlaceGoes targets={targets} />
            </li>
          )
        })}
      </ol>
      <FoldButton fold={fold} more={text(`Xem thêm ${fold.rest} đội`, `Show ${fold.rest} more teams`)} />
    </div>
  )
}
