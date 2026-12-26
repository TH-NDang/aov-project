import { gameplayIcons } from "@aov/ui/components/gameplay-icons"
import { useWikiText } from "../../../context/wiki-context"
import type { GivenStat } from "./item-given-model"
import "./item-given.css"

/**
 * What an item gives, along the foot of its card on the board: each stat's mark and figure in columns, in one colour.
 * They keep their places whatever is filtered on; the filtered ones only come forward. What an effect gives only at
 * times is left to the detail.
 */
export function ItemGiven({
  given,
  picked,
}: {
  given: readonly GivenStat[]
  /** The stats filtered on, by their keys. */
  picked: readonly string[]
}) {
  const text = useWikiText()
  return (
    <span className="wiki-item-given" data-picking={picked.length ? "" : undefined}>
      {given
        .filter(({ amount, always }) => always && amount)
        .map(({ filter, amount }) => {
          const Icon = gameplayIcons[filter.icon]
          return (
            <span key={filter.key} data-picked={picked.includes(filter.key) || undefined}>
              <Icon size={12} />
              {amount}
              <span className="sr-only">{text(filter.vi, filter.en)}</span>
            </span>
          )
        })}
    </span>
  )
}
