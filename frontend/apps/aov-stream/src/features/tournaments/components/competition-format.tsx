import type { CSSProperties } from "react"
import type { CompetitionStage, CompetitionView, DraftRule, StagePatch } from "@aov/community-contracts"
import { formatCalendarDate } from "@aov/ui/lib/time-zone"
import { playedOrder } from "@aov/community-contracts/match-honours"
import { StreamIcon } from "../../../components/stream-icon"
import { useStreamLocale } from "../../../components/stream-locale"
import { codeName, heroesRepeat, STAGE_FORMAT_NAMES } from "../../../lib/competition-model"
import { stageName } from "../../../lib/match-labels"
import { recordBoard, type RecordBoard } from "../../../lib/record-board"
import { stagePhases } from "../../../lib/stage-phases"
import { PatchPeek } from "./patch-peek"
import { Section } from "./section"
import "./competition-format.css"
import { BestOf } from "../../../components/abbr"

/** The rules that order teams level on points, in Vietnamese and in English. */
const TIE_BREAKERS: Record<string, readonly [string, string]> = {
  HEAD_TO_HEAD: ["đối đầu", "head-to-head"],
  GAME_DIFF: ["hiệu số ván", "game difference"],
  GAME_WINS: ["số ván thắng", "game wins"],
}

/** The draft rule of a stage, in Vietnamese and in English. */
const DRAFT_RULES: Record<DraftRule, readonly [string, string]> = {
  GLOBAL: [
    "Cấm chọn toàn cục: đội không chọn lại tướng đã dùng trong loạt",
    "Global ban/pick: no team picks a hero again in a series",
  ],
  STANDARD: [
    "Cấm chọn thường: đội được chọn lại tướng đã dùng trong loạt",
    "Standard ban/pick: a team may pick a hero again in a series",
  ],
}

/** One game update used during a stage: when it was used, its name and day, and the publisher's notes. */
function Patch({ patch }: { patch: StagePatch }) {
  const { text, languageTag } = useStreamLocale()
  const day = patch.releasedOn && formatCalendarDate(patch.releasedOn, undefined, languageTag)
  const name = patch.name || (day ? text(`Bản ${day}`, `Patch of ${day}`) : text("Bản cập nhật", "Game update"))
  return (
    <li>
      {patch.label && <span className="tn-format-when">{patch.label}</span>}
      {patch.patchId ? (
        // A line that points to the Wiki opens the patch's card there, with the way to its page.
        <PatchPeek
          patchKey={{ id: patch.patchId }}
          known={{ title: patch.name, day: patch.releasedOn, season: patch.seasonName }}
        >
          <button type="button" className="tn-patch-name">
            <strong>{name}</strong>
          </button>
        </PatchPeek>
      ) : (
        <strong>{name}</strong>
      )}
      <span className="tn-patch-facts">
        {patch.seasonName && <span>{patch.seasonName}</span>}
        {patch.name && day && <span>{text(`ra mắt ${day}`, `released ${day}`)}</span>}
      </span>
      {patch.note?.trim() && <span>{patch.note}</span>}
      {patch.sourceUrl && (
        <a href={patch.sourceUrl} target="_blank" rel="noreferrer noopener">
          {text("Ghi chú cập nhật", "Patch notes")}
          <StreamIcon name="external" size={13} />
        </a>
      )}
    </li>
  )
}

/** One card of the format: a stage, or groups played side by side alike, which share it. */
type FormatCard = {
  key: string
  names: string[]
  from: string | null
  to: string | null
  type: string | null | undefined
  bestOf: number
  rules: string[]
  patches: StagePatch[]
  /** What the card says, to tell whether the next stage says the same. */
  same: string
}

/**
 * The rules of a stage as short lines, each said once; `board` where the stage is played on records. `several` where
 * the lines speak for groups played alike side by side, each sending its own teams on.
 */
function stageRules(
  stage: CompetitionStage,
  board: RecordBoard | null,
  text: (vi: string, en: string) => string,
  several = false,
) {
  // A Swiss stage stored as a round robin keeps none of a round robin's rules.
  const roundRobin = stage.format === "ROUND_ROBIN" && !board
  return [
    board &&
      text(
        `${board.need} thắng đi tiếp, ${board.need} thua bị loại`,
        `${board.need} wins go through, ${board.need} losses are out`,
      ),
    roundRobin && stage.legs > 1 && text(`Đấu ${stage.legs} lượt`, `${stage.legs} legs`),
    roundRobin &&
      stage.advance > 0 &&
      (several
        ? text(
            `Mỗi bảng ${stage.advance} đội đi tiếp`,
            `${stage.advance} ${stage.advance === 1 ? "team" : "teams"} of each group advance`,
          )
        : text(
            `${stage.advance} đội đi tiếp`,
            `${stage.advance} ${stage.advance === 1 ? "team advances" : "teams advance"}`,
          )),
    roundRobin &&
      stage.tieBreakers.length > 0 &&
      text("Bằng điểm thì xét ", "Level on points: ") +
        stage.tieBreakers
          .map((rule) => (TIE_BREAKERS[rule] ? text(...TIE_BREAKERS[rule]) : rule))
          .join(text(", rồi ", ", then ")),
    stage.draftRule && text(...DRAFT_RULES[stage.draftRule]),
    // Only a best-of-seven opens every hero again in its last game.
    stage.draftRule === "GLOBAL" &&
      stage.bestOf >= 7 &&
      text(`Ván ${stage.bestOf} được chọn lại mọi tướng`, `Game ${stage.bestOf} opens every hero again`),
    stage.sideSelection === "HOME_FIRST_THEN_LOSER" &&
      text(
        "Chọn bên: đội đứng trước chọn ván 1, sau đó đội thua chọn",
        "Sides: the first-listed team picks in game 1, then the loser of each game",
      ),
    stage.rulesNote?.trim(),
  ].filter((rule): rule is string => !!rule)
}

/**
 * How a competition is played, as one board read left to right in time: each stage over the columns of the game
 * updates used in it, its own rules under its name, and the rules every stage shares said once at the foot. Groups
 * played side by side on the same days, rules and updates make one card under all their names.
 */
export function CompetitionFormat({ view }: { view: CompetitionView }) {
  const { text, languageTag } = useStreamLocale()
  const { plan } = view.content
  if (!plan.stages.length) return null
  const phases = new Map(stagePhases(view).map((phase) => [phase.stage.code, phase]))
  const day = (value: string) => formatCalendarDate(value, undefined, languageTag)
  const patched = plan.stages.some((stage) => !!stage.patches?.length)
  const cards: FormatCard[] = []
  for (const stage of playedOrder(plan.stages, plan.matches)) {
    const board = recordBoard(view, stage)
    const phase = phases.get(stage.code)
    const type = board
      ? text(`Swiss (${board.rounds} lượt)`, `Swiss (${board.rounds} rounds)`)
      : codeName(STAGE_FORMAT_NAMES, stage.format, text)
    const rules = stageRules(stage, board, text)
    const patches = (stage.patches ?? []).map((patch) =>
      patch.label?.trim() === stageName(stage.name) ? { ...patch, label: null } : patch,
    )
    const from = phase?.startsOn ?? null
    const to = phase?.endsOn ?? null
    const same = JSON.stringify([from, to, type, stage.bestOf, rules, patches])
    const last = cards.at(-1)
    // Groups played alike side by side share a card, whose lines then speak for each of them.
    if (last?.same === same) {
      last.names.push(stageName(stage.name))
      last.rules = stageRules(stage, board, text, true)
    } else
      cards.push({
        key: stage.code,
        names: [stageName(stage.name)],
        from,
        to,
        type,
        bestOf: stage.bestOf,
        rules,
        patches,
        same,
      })
  }
  const shared = cards[0]!.rules.filter((rule) => cards.length > 1 && cards.every(({ rules }) => rules.includes(rule)))
  const columns = cards.reduce((sum, { patches }) => sum + Math.max(1, patches.length), 0)
  const names = new Intl.ListFormat(languageTag, { type: "conjunction" })
  let at = 1
  return (
    <Section title={patched ? text("Thể thức và bản cập nhật", "Format and game updates") : text("Thể thức", "Format")}>
      <div className="tn-format-board" style={{ "--format-columns": columns } as CSSProperties}>
        {cards.map((card) => {
          const span = Math.max(1, card.patches.length)
          const column = at
          at += span
          const own = card.rules.filter((rule) => !shared.includes(rule))
          return (
            <section
              key={card.key}
              className="tn-format-stage"
              style={{ "--stage-column": column, "--stage-span": span } as CSSProperties}
            >
              <header>
                <h3>{names.format(card.names)}</h3>
                <p>
                  {card.from && card.to && (
                    <span>
                      <StreamIcon name="calendar" size={14} />
                      {card.from === card.to ? day(card.from) : `${day(card.from)} – ${day(card.to)}`}
                    </span>
                  )}
                  {card.type && <span>{card.type}</span>}
                  <span>
                    <BestOf games={card.bestOf} />
                  </span>
                </p>
              </header>
              {own.length > 0 && (
                <ul className="tn-format-rules">
                  {own.map((rule) => (
                    <li key={rule}>{rule}</li>
                  ))}
                </ul>
              )}
              {card.patches.length > 0 && (
                <ul className="tn-format-patches" aria-label={text("Bản cập nhật đã dùng", "Game updates used")}>
                  {card.patches.map((patch, index) => (
                    <Patch key={index} patch={patch} />
                  ))}
                </ul>
              )}
            </section>
          )
        })}
      </div>
      {shared.length > 0 && (
        <p className="tn-format-shared">
          <b>{text("Cả giải", "Every stage")}</b>
          {shared.map((rule) => (
            <span key={rule}>{rule}</span>
          ))}
        </p>
      )}
      {heroesRepeat(plan) && (
        <p className="tn-format-note">
          {text(
            "Đội được chọn lại tướng trong loạt nên giải không có thống kê tướng.",
            "Teams could pick a hero again within a series, so the tournament has no hero statistics.",
          )}
        </p>
      )}
    </Section>
  )
}
