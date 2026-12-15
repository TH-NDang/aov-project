import type { Lane } from "@aov/community-contracts"
import { useStreamLocale } from "../../../components/stream-locale"
import { capital } from "../../../lib/capital"
import { gamesText, laneName } from "../../../lib/feed-words"
import {
  choices,
  duelGames,
  findGames,
  namesSide,
  ordersByLength,
  soleHero,
  type GameOrder,
} from "../../../lib/finder-model"
import { filtered, lengthCounts, lengthOf, UNFILTERED } from "../../../lib/found-model"
import { lengthWords } from "../../../lib/question-words"
import { FilterMenu, type FilterGroup } from "./filter-menu"
import type { Finder } from "./find-question"
import type { FilterOption } from "./schedule-controls"
import "./find-filters.css"

/** The filters of the finder, each choice with the games it leaves; none leaves nothing. */
function useFilterGroups({ data, question }: Finder): FilterGroup[] {
  const { text } = useStreamLocale()
  const { games } = data.feed
  const sided = namesSide(question)
  // The chip draws the games beside the name, as the chips of a hero's panel do.
  const counted = (value: string, name: string, count: number): FilterOption => [value, capital(name), undefined, count]
  /** The two values of a condition in their usual order, those that leave games. */
  const both = (key: "won" | "side", values: [string, string][]): FilterOption[] => {
    const counts = choices(games, question, key)
    return values.flatMap(([value, name]): FilterOption[] => {
      const count = counts.get(value)
      return count ? [counted(value, name, count)] : []
    })
  }
  const group = (key: string, label: string, value: string | null, options: FilterOption[]): FilterGroup => ({
    key,
    label,
    value: value ?? "all",
    options,
  })
  const ofAnyLength = findGames(games, { ...question, min: null, max: null })
  const asked = question.min != null || question.max != null
  const offered = lengthOf(question)
  const lengths = lengthCounts(ofAnyLength)
    .filter((length) => length.games > 0)
    .map((length) => counted(length.key, lengthWords(length, text), length.games))
  // Minutes of its own, from a link of another page, are one more choice while they are asked for.
  const own: FilterOption[] = asked && !offered ? [["own", capital(lengthWords(question, text))]] : []
  const won = question.won == null ? null : question.won ? "win" : "loss"
  // Two heroes who always met in one lane are not told apart by it, and those who never did have no such games.
  const duels = duelGames(games, question)
  const narrows = duels != null && (question.duel || (duels > 0 && duels < findGames(games, question).length))
  return [
    group(
      "won",
      text("Kết quả", "Result"),
      won,
      sided || won
        ? both("won", [
            ["win", text("thắng", "won")],
            ["loss", text("thua", "lost")],
          ])
        : [],
    ),
    group(
      "side",
      text("Bên", "Side"),
      question.side,
      sided || question.side
        ? both("side", [
            ["BLUE", text("bên xanh", "blue side")],
            ["RED", text("bên đỏ", "red side")],
          ])
        : [],
    ),
    group("length", text("Độ dài", "Length"), asked ? (offered?.key ?? "own") : null, [...own, ...lengths]),
    {
      ...group(
        "duel",
        text("Đối đầu", "Duel"),
        question.duel ? "on" : null,
        narrows ? [counted("on", text("cùng đường", "same lane"), duels)] : [],
      ),
      alone: true,
    },
    group(
      "lane",
      text("Đường", "Lane"),
      question.lane,
      soleHero(question)?.role === "pick" || question.player
        ? [...choices(games, question, "lane")]
            .sort((x, y) => y[1] - x[1])
            .map(([lane, count]) => counted(lane, laneName(lane as Lane, text), count))
        : [],
    ),
  ]
}

/** The key of the order of the games among the filters; none chosen leaves the newest first. */
const ORDER = "order"

/** The filters of the finder behind one button, with the order of the games among them. */
export function FindFilter({ finder }: { finder: Finder }) {
  const { text, languageTag } = useStreamLocale()
  const { question, found, order, ask } = finder
  const groups = [
    ...useFilterGroups(finder),
    {
      key: ORDER,
      label: text("Thứ tự", "Order"),
      value: order === "new" ? "all" : order,
      options: ordersByLength(found)
        ? ([
            ["short", text("Ván ngắn trước", "Shortest first")],
            ["long", text("Ván dài trước", "Longest first")],
          ] as FilterOption[])
        : [],
    },
  ]
  return (
    <FilterMenu
      title={text("Lọc ván", "Filter games")}
      groups={groups}
      result={gamesText(found.length, text, languageTag)}
      onChange={(key, value) =>
        key === ORDER
          ? ask(question, undefined, value === "all" ? "new" : (value as GameOrder))
          : ask(filtered(question, key, value))
      }
      onReset={() => ask({ ...question, ...UNFILTERED }, undefined, "new")}
      className="tn-find-filter"
      unit={text("Số bên mỗi lựa chọn là số ván còn lại.", "The number by each choice is the games it leaves.")}
    />
  )
}
