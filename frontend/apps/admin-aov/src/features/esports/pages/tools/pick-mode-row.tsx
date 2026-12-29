import type { GameContent } from "@aov/community-contracts"
import { Button } from "@aov/ui/components/button"
import { readDraft } from "../../model/draft"
import { heroKeys } from "../../model/series-rules"
import type { GameDesk } from "../game-desk"

/** Whether the game holds a ban or a turn, which a blind pick never has. */
const drafted = (content: GameContent) =>
  readDraft(content).turns.length > 0 || content.sides.some((side) => side.bans.some((ban) => heroKeys(ban).length > 0))

/** A hero both teams field, which only a blind pick allows. */
function sharedHero({ sides }: GameContent) {
  const [one, other] = sides
  const taken = new Set(one?.participants.flatMap(({ hero }) => heroKeys(hero)))
  return other?.participants.find(({ hero }) => heroKeys(hero).some((key) => taken.has(key)))?.hero ?? null
}

/** How the teams picked: with bans and in turns, or blind. A game that holds a ban or a turn cannot be a blind pick. */
export function PickModeRow({ desk }: { desk: GameDesk }) {
  const { entry, view, editable } = desk
  const { content } = entry
  const blind = !!content.blindPick
  if (!blind && drafted(content)) return null

  const change = () => {
    const shared = blind ? sharedHero(content) : null
    if (shared) {
      desk.say(`Hai đội đều dùng ${shared.name ?? "một tướng"} ở ván này, chỉ ván chọn kín mới được như vậy.`)
      return
    }
    void desk.record({
      text: blind ? `Ván ${view.number} có cấm chọn` : `Ván ${view.number} là ván chọn kín`,
      apply: (current) => ({ ...current, blindPick: !blind }),
      revert: (current) => ({ ...current, blindPick: blind }),
    })
  }
  return (
    <div className="esp-gt-row" role="group" aria-label="Cách chọn tướng">
      <span>Cách chọn tướng</span>
      <span className="esp-gt-value">{blind ? "Chọn kín, không có lượt cấm" : "Có cấm chọn"}</span>
      <span className="esp-gt-acts">
        {editable && (
          <Button type="button" size="xs" variant="secondary" onClick={change}>
            {blind ? "Đổi sang có cấm chọn" : "Đổi sang chọn kín"}
          </Button>
        )}
      </span>
    </div>
  )
}
