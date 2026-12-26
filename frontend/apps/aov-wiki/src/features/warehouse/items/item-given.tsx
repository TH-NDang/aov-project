import { gameplayIcons } from "@aov/ui/components/gameplay-icons"
import { useWikiText } from "../../../context/wiki-context"
import type { GivenStat } from "./item-given-model"
import "./item-given.css"

/**
 * What an item gives, under its name on the board: each stat's mark and figure, in one colour. They keep their order
 * whatever is filtered on; the filtered ones only come forward. What an effect gives only at times is left to the
 * detail, unless the reader is filtering on it.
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
        .filter(({ filter, amount, always }) => (always && amount) || picked.includes(filter.key))
        .map(({ filter, amount, always }) => {
          const Icon = gameplayIcons[filter.icon]
          const name = text(filter.vi, filter.en)
          return (
            <span
              key={filter.key}
              data-picked={picked.includes(filter.key) || undefined}
              data-at-times={!always || undefined}
            >
              <Icon size={13} />
              {amount}
              <span className="sr-only">{name}</span>
            </span>
          )
        })}
    </span>
  )
}
