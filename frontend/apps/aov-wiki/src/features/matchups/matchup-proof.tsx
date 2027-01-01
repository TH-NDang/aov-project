import type { ReactNode } from "react"
import { WikiIcon } from "../../components/wiki-icon"
import { useWikiContext, useWikiText } from "../../context/wiki-context"
import { patchDayLabel } from "../../lib/patch-day-label"
import { marketName } from "@aov/ui/lib/locale-text"
import { Pips, useLanes } from "./matchup-parts"
import { isContested, type DraftsSeen, type Matchup } from "./model/matchup-model"
import {
  HEALING_NOTES,
  LEVEL_WORDS,
  REASON_WORDS,
  SOURCE_WORDS,
  weaknessOf,
  withAbilities,
} from "./model/matchup-words"
import { useMatchupsData } from "./use-matchups"

/** What of two heroes' abilities makes the one beat the other. */
export function KitReasons({ matchup }: { matchup: Matchup }) {
  const text = useWikiText()
  const { heroName } = useMatchupsData()
  const { over, under, kit } = matchup
  return (
    <ul className="wiki-matchup-card-kit">
      {kit!.answers.map((answer) => {
        const words = REASON_WORDS[answer.reason]
        const note = answer.reason === "healing" && HEALING_NOTES[over]
        return (
          <li key={answer.reason}>
            <b>{text(...words.name)}</b>
            <span>
              {heroName(over)}: {withAbilities(text(...words.over), answer.over, text)}
            </span>
            <span>
              {heroName(under)}: {weaknessOf(answer.reason, answer.under, under, text)}
            </span>
            {note && <span>{text(...note)}</span>}
          </li>
        )
      })}
    </ul>
  )
}

/** Told only from as many cases as this, in a year and in one event. */
const LEAST_IN_YEAR = 2
/** Only what is this much over the usual is told. */
const CLEARLY = 1.15

/** What each source says of a pair, folded under one line: it is how the pair was judged, not what the card is for. */
export function MatchupProof({ matchup }: { matchup: Matchup }) {
  const text = useWikiText()
  const { locale } = useWikiContext()
  const { model, heroName } = useMatchupsData()
  const lanes = useLanes()
  const { level, year, latest, boards, guess } = matchup
  const [over, under] = [heroName(matchup.over), heroName(matchup.under)]
  const figure = (value: number) =>
    value.toLocaleString(locale, { maximumFractionDigits: value < 10 ? 1 : 0, minimumFractionDigits: 0 })
  const told = (seen: DraftsSeen | undefined, least: number) =>
    seen
      ? [
          seen.picked >= least &&
            seen.picked > seen.pickedUsual * CLEARLY &&
            text(
              `Chọn ${over} khi đối thủ có ${under}: ${seen.picked} lần, thường ${figure(seen.pickedUsual)}`,
              `${over} picked into ${under}: ${seen.picked} times, usually ${figure(seen.pickedUsual)}`,
            ),
          seen.banned >= least &&
            seen.banned > seen.bannedUsual * CLEARLY &&
            text(
              `Cấm ${over} khi đang giữ ${under}: ${seen.banned} lần, thường ${figure(seen.bannedUsual)}`,
              `${over} banned to protect ${under}: ${seen.banned} times, usually ${figure(seen.bannedUsual)}`,
            ),
        ].filter((line) => line !== false)
      : []

  const proof: { key: string; name: ReactNode; lines: string[] }[] = []
  if (matchup.drafts > 0) {
    const ofYear = told(year, LEAST_IN_YEAR)
    const ofLatest = told(latest, 1)
    proof.push({
      key: "events",
      name: (
        <>
          {text(...SOURCE_WORDS.events)}
          <Pips count={matchup.drafts} />
        </>
      ),
      lines: [
        ...(ofYear.length ? ofYear : [text("Nhỉnh hơn bình thường.", "A little over the usual.")]),
        ...ofLatest.map((line) => `${model.counted.latestEvent}. ${line}`),
      ],
    })
  }
  if (boards.length)
    proof.push({
      key: "ranked",
      name: (
        <>
          {text(...SOURCE_WORDS.ranked)}
          <Pips count={boards.length} />
        </>
      ),
      lines: [
        text(
          `Thắng nhiều khi gặp ở ${boards.map((code) => marketName(code, locale)).join(", ")}`,
          `Wins more often when they meet: ${boards.map((code) => marketName(code, locale)).join(", ")}`,
        ),
      ],
    })
  if (matchup.starsListed > 0)
    proof.push({
      key: "players",
      name: (
        <>
          {text(...SOURCE_WORDS.players)}
          <Pips count={matchup.stars} />
        </>
      ),
      lines: [
        matchup.lanes.map((lane) => lanes.lane(lane).label).join(", "),
        text(
          `Chấm ngày ${patchDayLabel(model.counted.listed, "UTC")}`,
          `Rated on ${patchDayLabel(model.counted.listed, "UTC")}`,
        ),
        ...(matchup.stars < matchup.starsListed
          ? [text("Tính một nửa vì bộ chiêu đã đổi từ đó", "Counts half, abilities have changed since")]
          : []),
      ],
    })
  if (guess) {
    const like = guess.heroes.map(heroName).join(", ")
    proof.push({
      key: "guess",
      name: text("Chưa đủ số liệu", "Not enough figures"),
      lines: [
        !like
          ? text(
              "Suy từ vài ván và các tướng có bộ chiêu giống.",
              "Read from a few games and heroes with alike abilities.",
            )
          : guess.alike === "over"
            ? text(
                `${like} có bộ chiêu giống ${over} và khắc chế ${under}.`,
                `${like} have abilities like ${over} and counter ${under}.`,
              )
            : text(
                `${over} khắc chế ${like}, những tướng có bộ chiêu giống ${under}.`,
                `${over} counters ${like}, who have abilities like ${under}.`,
              ),
      ],
    })
  }
  if (!proof.length)
    return (
      <p className="wiki-matchup-card-note">
        {text(
          "Suy từ mô tả chiêu, chưa có số liệu cho cặp này.",
          "Read from the abilities, no figures for this pair yet.",
        )}
      </p>
    )
  return (
    <details className="wiki-matchup-card-proof">
      <summary>
        <span>{text(`${over} khắc chế ${under}`, `${over} counters ${under}`)}</span>
        {level > 0 && <Pips count={level} />}
        <small>
          {level >= 0
            ? text(...LEVEL_WORDS[level]!)
            : isContested(model, matchup)
              ? text(`Nghiêng về ${under}`, `Leans to ${under}`)
              : text("Chưa đủ rõ", "Not clear")}
        </small>
        <WikiIcon name="chevron" size={16} />
      </summary>
      <ul>
        {proof.map(({ key, name, lines }) => (
          <li key={key}>
            <b>{name}</b>
            {lines.filter(Boolean).map((line) => (
              <span key={line}>{line}</span>
            ))}
          </li>
        ))}
      </ul>
    </details>
  )
}
