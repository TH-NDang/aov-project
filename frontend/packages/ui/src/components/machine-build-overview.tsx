import type { ReactNode } from "react"
import { localeText } from "@aov/ui/lib/locale-text"
import { buildChange, roleIn, type ItemNotes, type MachineNames, type MadeBuild } from "@aov/ui/lib/machine-build"
import { planText, roleWords } from "@aov/ui/lib/machine-build-words"
import "./machine-build.css"

/**
 * A machine build at a glance (ADR-103): how the hero fights, the six items in buying order with what each is for, and
 * what changed against the version before. `piece` draws an item of the build, `icon` a small one beside its name.
 */
export function MachineBuildOverview({
  hero,
  items,
  made,
  notes,
  names,
  piece,
  icon,
  locale = "vi-VN",
}: {
  /** The hero's name. */
  hero: string
  /** The build as it stands, in buying order. */
  items: readonly string[]
  made: MadeBuild
  notes: ItemNotes
  names: MachineNames
  piece: (itemId: string, slot: number) => ReactNode
  icon: (itemId: string) => ReactNode
  locale?: string
}) {
  const text = localeText(locale)
  return (
    <div className="aov-mkb-overview">
      <p className="aov-mkb-plan">{planText(hero, items, made, notes, locale)}</p>
      <ol className="aov-mkb-strip" aria-label={text("Sáu món theo thứ tự mua", "Six items in buying order")}>
        {items.map((id, slot) => {
          const role = roleIn(made, id, notes)
          return (
            <li key={`${slot}-${id}`}>
              <span className="aov-mkb-piece">
                {piece(id, slot)}
                <span className="aov-mkb-order">{slot + 1}</span>
                {notes.get(id)?.fresh && <span className="aov-mkb-fresh">{text("Món mới", "New")}</span>}
              </span>
              <span className="aov-mkb-called">{names.item(id)}</span>
              {role && (
                <span className="aov-mkb-role" data-role={role}>
                  {roleWords(role, locale)}
                </span>
              )}
            </li>
          )
        })}
      </ol>
      <Change items={items} made={made} names={names} icon={icon} locale={locale} />
    </div>
  )
}

function Change({
  items,
  made,
  names,
  icon,
  locale,
}: {
  items: readonly string[]
  made: MadeBuild
  names: MachineNames
  icon: (itemId: string) => ReactNode
  locale: string
}) {
  const text = localeText(locale)
  if (!made.previous.length) {
    const like = made.like.map(names.hero).join(", ")
    return (
      <p className="aov-mkb-change">
        {text(
          `Tướng mới, máy dựa vào các tướng đánh giống nhất: ${like}.`,
          `A new hero, worked out from the heroes who fight most alike: ${like}.`,
        )}
      </p>
    )
  }
  const { added, dropped } = buildChange(items, made.previous)
  if (!added.length)
    return (
      <p className="aov-mkb-change">
        {text("Giống hệt build của bản trước.", "The same items as in the version before.")}
      </p>
    )
  return (
    <ul className="aov-mkb-change" aria-label={text("Khác bản trước", "Against the version before")}>
      <li aria-hidden="true">{text("Khác bản trước:", "Against the version before:")}</li>
      {dropped.map((id) => (
        <li key={id} data-gone="">
          {icon(id)}
          {text(`bỏ ${names.item(id)}`, `${names.item(id)} out`)}
        </li>
      ))}
      {added.map((id) => (
        <li key={id}>
          {icon(id)}
          {text(`thêm ${names.item(id)}`, `${names.item(id)} in`)}
        </li>
      ))}
    </ul>
  )
}
