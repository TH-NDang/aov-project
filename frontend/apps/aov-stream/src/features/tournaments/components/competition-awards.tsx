import type { CompetitionView, Lane, TournamentAward } from "@aov/community-contracts"
import { HeroLaneIcon } from "@aov/ui/components/hero-marks"
import { LocalMoney } from "@aov/ui/components/local-money"
import { FoldButton } from "../../../components/fold-button"
import { EntityPageLink, EntityPicture } from "../../../components/go-link"
import { HonourBadge } from "../../../components/mvp-badge"
import { TeamName } from "../../../components/team-name"
import { StreamImage } from "../../../components/stream-image"
import { useStreamLocale } from "../../../components/stream-locale"
import { awardGroups, awardWeeks, type AwardGroup, type AwardWeek } from "../../../lib/award-board"
import { awardTeam } from "../../../lib/crew-model"
import { laneName } from "../../../lib/feed-words"
import { LANES } from "../../../lib/tournament-model"
import { competitionAwards } from "../../../lib/peek-honours"
import { paidAward } from "../../../lib/prize-awards"
import { awardShare } from "../../../lib/prize-model"
import { useEntryState } from "../../../lib/use-entry-state"
import { Section } from "./section"
import "./competition-awards.css"
import { MetaFacts } from "@aov/ui/components/meta-facts"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { Tip } from "../../../components/stream-tip"

/**
 * One award: the player's photo or the team's logo, the name and the team, and the money. In a line-up, the lane the
 * player stood in leads the row and is named before the team.
 */
function Award({
  view,
  award,
  lane,
  column = false,
}: {
  view: CompetitionView
  award: TournamentAward
  /** The player's lane, where the award is one place of a line-up; null where that place is not known. */
  lane?: Lane | null
  /** Whether the place is a column of a line-up set in one row, its lane over it in place of before it. */
  column?: boolean
}) {
  const { text, languageTag } = useStreamLocale()
  const { tournament, teams, players } = view.content
  const team = awardTeam(award, teams)
  const logo = team?.id ? teams[team.id] : Object.values(teams).find((item) => item.name === team?.name)
  const photo = award.playerId ? players[award.playerId]?.photoUrl : undefined
  // Recorded without money, an award takes what the announced lines pay it.
  const recorded = award.prizeUsd != null || award.prizeLocal != null
  const share = recorded ? null : awardShare(view, award.title)
  return (
    <li className="tn-award" data-column={column || undefined}>
      {column && lane && (
        <span className="tn-award-head" aria-hidden="true">
          <HeroLaneIcon lane={lane} size={14} />
          {laneName(lane, text)}
        </span>
      )}
      {lane !== undefined && !column && (
        <span className="tn-award-lane" data-blank={!lane || undefined}>
          {lane ? (
            <HeroLaneIcon lane={lane} size={16} />
          ) : (
            <span className="sr-only">{text("Chưa rõ vị trí", "Lane not known")}</span>
          )}
        </span>
      )}
      <EntityPicture kind="PLAYER" id={award.playerId}>
        {photo ? (
          <StreamImage src={photo} name={award.recipientName} />
        ) : (
          <StreamImage
            src={logo?.logoUrl}
            darkSrc={logo?.logoDarkUrl}
            logo={!!(logo?.logoUrl || logo?.logoDarkUrl)}
            name={award.recipientName}
          />
        )}
      </EntityPicture>
      <span className="tn-award-text">
        <strong>
          {award.playerId ? (
            <EntityPageLink kind="PLAYER" id={award.playerId} name={award.recipientName} />
          ) : (
            award.recipientName
          )}
        </strong>
        {(team || lane) && (
          <Tip label={team?.name} cut>
            <span>
              <MetaFacts
                oneLine
                facts={[
                  lane &&
                    !column && { key: "lane", value: <span className="tn-award-at">{laneName(lane, text)}</span> },
                  team && {
                    key: "team",
                    value: team.id ? (
                      <EntityPageLink kind="TEAM" id={team.id} name={team.name}>
                        {/* Beside the lane of a line-up, the team goes by its short name, as the logo beside it does. */}
                        <TeamName
                          team={{ name: (lane && logo?.shortName) || team.name, shortName: logo?.shortName }}
                          bare
                        />
                      </EntityPageLink>
                    ) : (
                      <TeamName team={{ name: team.name, shortName: logo?.shortName }} bare />
                    ),
                  },
                ]}
              />
            </span>
          </Tip>
        )}
      </span>
      {(recorded || share != null) && (
        <LocalMoney
          amounts={
            recorded
              ? [
                  { amount: award.prizeUsd, currency: "USD" },
                  { amount: award.prizeLocal, currency: tournament.localCurrency },
                ]
              : [{ amount: share, currency: view.content.plan.currency }]
          }
          on={tournament.endsOn ?? tournament.startsOn}
          locale={languageTag}
          compact
        />
      )}
    </li>
  )
}

/** Titles that are not weekly a weekly board keeps beside it; more fall back to the list of every title. */
const LEAD_TITLES = 3

/** A player of a weekly award as a small chip: the lane where it is a line-up, the team's logo and the name. */
function WeekChip({ view, award, lane }: { view: CompetitionView; award: TournamentAward; lane?: Lane | null }) {
  const { text } = useStreamLocale()
  const team = awardTeam(award, view.content.teams)
  const logo = team?.id ? view.content.teams[team.id] : undefined
  const chip = (
    <span className="tn-week-chip">
      {lane && <HeroLaneIcon lane={lane} size={14} />}
      <span className="tn-week-logo">
        <StreamImage src={logo?.logoUrl} darkSrc={logo?.logoDarkUrl} logo name={logo?.shortName || team?.name || ""} />
      </span>
      {award.playerId ? (
        <EntityPageLink kind="PLAYER" id={award.playerId} name={award.recipientName} />
      ) : (
        award.recipientName
      )}
    </span>
  )
  return (
    <Tip label={award.recipientName} line={[lane && laneName(lane, text), team?.name].filter(Boolean).join(", ")}>
      {chip}
    </Tip>
  )
}

/**
 * Whether every week's line-up names each lane once, in lane order: then the lanes head the line-up's columns once,
 * instead of standing before every name.
 */
function lanesInColumns(weeks: AwardWeek[]) {
  const named = weeks.filter((row) => row.lineup.length > 0)
  return named.length > 0 && named.every((row) => inLaneOrder(row.lineup))
}

/** Whether a line-up names each lane once, in lane order. */
function inLaneOrder(places: { lane?: Lane | null }[]) {
  return places.length === LANES.length && places.every(({ lane }, index) => lane === LANES[index])
}

/**
 * The weekly awards as one row a week, the latest first: the week, its best players, and its best line-up with each
 * player at their lane. Where every line-up names each lane once, the lanes head its columns. On a phone a row stands
 * as the week over its players, each side named once, each player of a line-up by their lane.
 */
function WeekBoard({ view, weeks }: { view: CompetitionView; weeks: AwardWeek[] }) {
  const { text, languageTag } = useStreamLocale()
  const players = text("MVP tuần", "MVP of the week")
  const lineup = text("Đội hình tiêu biểu", "Best line-up")
  const columns = lanesInColumns(weeks)
  return (
    <table className="tn-week-board" data-lane-columns={columns || undefined}>
      <thead>
        <tr>
          <th scope="col">{text("Tuần", "Week")}</th>
          <th scope="col">{players}</th>
          <th scope="col">
            {columns ? (
              <>
                <span className="tn-week-head">{lineup}</span>
                <span className="tn-week-lineup" aria-hidden="true">
                  {LANES.map((lane) => (
                    <span key={lane} className="tn-week-lane">
                      <HeroLaneIcon lane={lane} size={14} />
                      {laneName(lane, text)}
                    </span>
                  ))}
                </span>
              </>
            ) : (
              lineup
            )}
          </th>
        </tr>
      </thead>
      <tbody>
        {weeks.map((row) => (
          <tr key={row.week}>
            <th scope="row">
              <span className="tn-week-word">{text("Tuần", "Week")} </span>
              {row.week.toLocaleString(languageTag)}
            </th>
            <td data-side={players}>
              {row.players.map(({ award }, index) => (
                <WeekChip key={index} view={view} award={award} />
              ))}
            </td>
            <td data-side={lineup}>
              <span className="tn-week-lineup">
                {row.lineup.map(({ award, lane }, index) => (
                  <WeekChip key={index} view={view} award={award} lane={lane} />
                ))}
              </span>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

/** The awards that are not weekly, each title on a plate of its own beside the weekly board, the Finals MVP first. */
function LeadAwards({ view, groups }: { view: CompetitionView; groups: AwardGroup[] }) {
  return (
    <dl className="tn-awards">
      {groups.map((group) => (
        <div key={group.title} className="tn-awards-lead">
          <dt>{group.finals ? <HonourBadge honour="FMVP" /> : group.title}</dt>
          <dd>
            <ul>
              {group.awards.map(({ award, lane }, index) => (
                <Award key={index} view={view} award={award} lane={group.lineup ? lane : undefined} />
              ))}
            </ul>
          </dd>
        </div>
      ))}
    </dl>
  )
}

/**
 * Awards grouped by title, since a weekly award names several players, the Finals MVP of the final first where no award
 * names one, under its FMVP plate; each with its money as recorded, else as the announced lines pay it. A line-up shows
 * each player at their lane, in lane order. The first `preview` titles show; the rest unfold. `wide` sets the titles
 * side by side under a section's heading, where they have a page's full width; else they make a card of a side column.
 * With the full width, weekly awards of several weeks make one board instead, a row a week, beside the few other titles.
 */
export function CompetitionAwards({
  view,
  preview,
  wide = false,
}: {
  view: CompetitionView
  preview: number
  wide?: boolean
}) {
  const { text } = useStreamLocale()
  const [open, setOpen] = useEntryState<boolean>("awards", false)
  const compact = usePageLayout() === "compact"
  // Awards the prize lines pay stand in the prize money, with what they pay; only the others are listed here.
  const all = awardGroups(view, competitionAwards(view, text("MVP chung kết", "Finals MVP"))).filter(
    (group) => !paidAward(view, group),
  )
  if (!all.length) return null
  const shown = open ? all : all.slice(0, preview)
  const hidden = all.length - shown.length
  const title = text("Giải thưởng cá nhân", "Individual awards")
  const list = (
    <>
      <dl className="tn-awards" data-wide={wide || undefined}>
        {shown.map((group) => {
          // With a page's width, a line-up naming each lane once stands in one row, its lanes heading the columns.
          const row = wide && !compact && group.lineup && inLaneOrder(group.awards)
          return (
            <div key={group.title} data-lineup={group.lineup || undefined} data-row={row || undefined}>
              <dt>{group.finals ? <HonourBadge honour="FMVP" /> : group.title}</dt>
              <dd>
                <ul>
                  {group.awards.map(({ award, lane }, index) => (
                    <Award key={index} view={view} award={award} lane={group.lineup ? lane : undefined} column={row} />
                  ))}
                </ul>
              </dd>
            </div>
          )
        })}
      </dl>
      <FoldButton
        fold={{ folds: all.length > preview, open, toggle: () => setOpen(!open) }}
        more={text(`Xem thêm ${hidden} giải thưởng`, `Show ${hidden} more ${hidden === 1 ? "award" : "awards"}`)}
      />
    </>
  )
  // Where weeks give their own awards, a page's full width sets them as one board, the other titles beside it.
  const { weeks, rest } = awardWeeks(all)
  if (wide && weeks.length > 1 && rest.length <= LEAD_TITLES)
    return (
      <Section title={title}>
        <div className="tn-awards-split" data-lead={rest.length > 0 || undefined}>
          {rest.length > 0 && <LeadAwards view={view} groups={rest} />}
          <WeekBoard view={view} weeks={weeks} />
        </div>
      </Section>
    )
  if (wide) return <Section title={title}>{list}</Section>
  return (
    <section className="tn-side-card" data-toc={title}>
      <h2>{title}</h2>
      {list}
    </section>
  )
}
