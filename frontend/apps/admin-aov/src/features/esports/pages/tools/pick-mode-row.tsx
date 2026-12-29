import { Button } from "@aov/ui/components/button"
import {
  drafted,
  PICK_MODES,
  PICK_MODE_WORDS,
  pickModeOf,
  sharedHero,
  type PickModeChoice,
} from "../../model/pick-mode"
import type { GameDesk } from "../game-desk"

/**
 * How the teams got their heroes: by a draft, by a blind pick, or both with the same five. A game that holds a ban or a
 * turn was drafted, so the row is not there for it.
 */
export function PickModeRow({ desk }: { desk: GameDesk }) {
  const { entry, view, editable } = desk
  const { content } = entry
  const mode = pickModeOf(content)
  if (mode === "DRAFT" && drafted(content)) return null

  const change = (next: PickModeChoice) => {
    const shared = next === "DRAFT" ? sharedHero(content) : null
    if (shared) {
      desk.say(`Hai đội đều dùng ${shared.name ?? "một tướng"} ở ván này, ván có cấm chọn không được như vậy.`)
      return
    }
    void desk.record({
      text: `Ván ${view.number}: ${PICK_MODE_WORDS[next].toLowerCase()}`,
      apply: (current) => ({ ...current, pickMode: next === "DRAFT" ? null : next }),
      revert: (current) => ({ ...current, pickMode: content.pickMode ?? null }),
    })
  }
  return (
    <div className="esp-gt-row" role="group" aria-label="Cách chọn tướng">
      <span>Cách chọn tướng</span>
      <span className="esp-gt-value">{PICK_MODE_WORDS[mode]}</span>
      <span className="esp-gt-acts">
        {editable &&
          PICK_MODES.filter((choice) => choice !== mode).map((choice) => (
            <Button key={choice} type="button" size="xs" variant="secondary" onClick={() => change(choice)}>
              {PICK_MODE_WORDS[choice]}
            </Button>
          ))}
      </span>
    </div>
  )
}
