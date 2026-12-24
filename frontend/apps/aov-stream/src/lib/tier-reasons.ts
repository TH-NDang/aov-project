import type { TierScore } from "@aov/community-contracts"
import type { TitleText } from "@aov/community-contracts/match-titles"
import {
  criterionReading,
  type TierCriterion,
  type TierFacts,
  type TierPart,
} from "@aov/community-contracts/tier-points"

/** What a criterion says of an event; `note` is what it was held against. */
export type TierReason = { criterion: TierCriterion; line: string; note?: string }

/** From this share of its points on, a criterion speaks for the event. */
const LEAST_GAIN = 0.5

function teams({ role, teams, abroad }: TierFacts, gain: boolean, text: TitleText) {
  if (gain)
    return role === "INTERNATIONAL"
      ? text("Nhiều đội mạnh từ các khu vực", "Strong teams from many regions")
      : text(
          `${abroad}/${teams} đội dự giải quốc tế cùng thời`,
          `${abroad}/${teams} teams at international events then`,
        )
  if (abroad === 0) return text("Không đội nào dự giải quốc tế cùng thời", "No team at an international event then")
  return abroad / teams < LEAST_GAIN
    ? text(
        `Chỉ ${abroad}/${teams} đội dự giải quốc tế cùng thời`,
        `Only ${abroad}/${teams} teams at international events then`,
      )
    : text(
        `${abroad}/${teams} đội dự giải quốc tế nhưng ít thắng`,
        `${abroad}/${teams} teams at international events, few wins`,
      )
}

function videos({ games, gamesWithVideo }: TierFacts, gain: boolean, text: TitleText) {
  if (games === 0) return text("Chưa có ván nào để xem", "No game to watch")
  if (gamesWithVideo === 0) return text("Chưa có video xem lại", "No game on video")
  if (gamesWithVideo === games) return text("Xem lại được mọi ván", "Every game on video")
  return gain
    ? text(`Xem lại được ${gamesWithVideo}/${games} ván`, `${gamesWithVideo}/${games} games on video`)
    : text(`Chỉ xem lại được ${gamesWithVideo}/${games} ván`, `Only ${gamesWithVideo}/${games} games on video`)
}

function reason(criterion: TierCriterion, facts: TierFacts, gain: boolean, text: TitleText, languageTag: string) {
  const { usualPrizeUsd, year } = facts
  const plain = criterionReading(criterion, { ...facts, usualPrizeUsd: null }, text, languageTag)
  switch (criterion) {
    case "ROLE":
      return { line: plain }
    case "FIELD":
      return { line: teams(facts, gain, text) }
    case "PRIZE": {
      if (gain || facts.prizeUsd == null || usualPrizeUsd == null) return { line: plain }
      const usual = `${usualPrizeUsd.toLocaleString(languageTag)} USD`
      return {
        line: text(`Thưởng ${plain}`, `${plain} prize`),
        note: text(`Giải quốc tế nay thưởng ${usual}`, `International events now pay ${usual}`),
      }
    }
    case "DRAFT":
      return gain || !facts.draftRule
        ? { line: plain }
        : { line: plain, note: text("Khác luật giải quốc tế nay dùng", "Not the rules of international events now") }
    case "VIDEO":
      return { line: videos(facts, gain, text) }
    case "YEAR":
      if (year == null) return { line: plain }
      return {
        line: gain
          ? text(`Đấu năm ${year}`, `Played in ${year}`)
          : text(`Đấu đã lâu, năm ${year}`, `Played long ago, in ${year}`),
      }
  }
}

/** What lifts the tier of an event and what holds it down, the weightiest first. What nothing is known of is left out. */
export function tierReasons({ parts, facts }: TierScore, text: TitleText, languageTag: string) {
  const known = parts.flatMap(({ points, most, criterion }: TierPart) =>
    points == null ? [] : [{ criterion, points, lost: most - points, gain: points / most >= LEAST_GAIN }],
  )
  const told = ({ criterion, gain }: (typeof known)[number]): TierReason => ({
    criterion,
    ...reason(criterion, facts, gain, text, languageTag),
  })
  return {
    gains: known
      .filter(({ gain }) => gain)
      .sort((a, b) => b.points - a.points)
      .map(told),
    losses: known
      .filter(({ gain }) => !gain)
      .sort((a, b) => b.lost - a.lost)
      .map(told),
  }
}
