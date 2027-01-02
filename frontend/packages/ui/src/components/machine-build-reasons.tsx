import type { ReactNode } from "react"
import { localeText } from "@aov/ui/lib/locale-text"
import {
  openSwaps,
  openTrials,
  opponentWords,
  pickOf,
  roleIn,
  type ItemNotes,
  type MachineNames,
  type MachineTrial,
  type MadeBuild,
} from "@aov/ui/lib/machine-build"
import {
  choicesFor,
  habitText,
  roleWords,
  shiftText,
  suitTexts,
  swapText,
  trialText,
  whatItDoes,
} from "@aov/ui/lib/machine-build-words"
import "./machine-build.css"

interface ReasonsProps {
  /** The hero's name. */
  hero: string
  /** The build as it stands, in buying order. */
  items: readonly string[]
  made: MadeBuild
  notes: ItemNotes
  names: MachineNames
  /** Draws an item, with its card where the app has one; `small` stands beside a name. */
  icon: (itemId: string, small?: boolean) => ReactNode
  locale?: string
}

/**
 * Why each item of a machine build is in it and what to buy instead, what to change against one kind of enemy team, and
 * what else is worth a try (ADR-103), with the numbers folded away. `onTake` offers to put a trial in the build.
 */
export function MachineBuildReasons({
  onTake,
  heading: Heading = "h3",
  locale = "vi-VN",
  ...build
}: ReasonsProps & {
  onTake?: (trial: MachineTrial) => void
  heading?: "h2" | "h3" | "h4"
}) {
  const { hero, items, made, notes, names, icon } = build
  const text = localeText(locale)
  const swaps = openSwaps(items, made)
  const trials = openTrials(items, made)
  const suits = suitTexts(hero, items, made, notes, locale)
  return (
    <div className="aov-mkb">
      <section>
        <Heading className="aov-mkb-title">{text("Vì sao mua từng món", "Why each item")}</Heading>
        <ol className="aov-mkb-list">
          {items.map((id, slot) => (
            <Reason key={`${slot}-${id}`} {...build} locale={locale} id={id} order={slot + 1} suit={suits.get(id)} />
          ))}
        </ol>
      </section>
      {trials.length > 0 && (
        <section>
          <Heading className="aov-mkb-title">
            {text("Món khác đáng thử ở bản này", "Other items worth a try in this version")}
          </Heading>
          <ul className="aov-mkb-list">
            {trials.map((trial) => (
              <li key={trial.itemId} className="aov-mkb-trade">
                <Trade from={icon(trial.replaces, true)} to={icon(trial.itemId, true)} />
                <div className="aov-mkb-words">
                  <p className="aov-mkb-name">
                    {names.item(trial.itemId)}
                    {notes.get(trial.itemId)?.fresh && <Fresh locale={locale} />}
                  </p>
                  <p>{trialText(trial, names, notes, locale)}</p>
                  {onTake && (
                    <button type="button" className="aov-mkb-take" onClick={() => onTake(trial)}>
                      {text("Đổi vào build", "Put in the build")}
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
      {swaps.length > 0 && (
        <section>
          <Heading className="aov-mkb-title">{text("Gặp đội này thì đổi", "What to change against")}</Heading>
          <ul className="aov-mkb-list">
            {swaps.map((swap) => (
              <li key={`${swap.against}-${swap.in}`} className="aov-mkb-trade">
                <Trade from={icon(swap.out, true)} to={icon(swap.in, true)} />
                <div className="aov-mkb-words">
                  <p className="aov-mkb-name">{opponentWords(swap.against, locale)}</p>
                  <p>{swapText(swap, names, notes, locale)}</p>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
      <Numbers items={items} made={made} names={names} locale={locale} />
    </div>
  )
}

const Fresh = ({ locale }: { locale: string }) => (
  <span className="aov-mkb-fresh">{localeText(locale)("Món mới", "New")}</span>
)

/** The item that goes, greyed, and the one that comes. */
const Trade = ({ from, to }: { from: ReactNode; to: ReactNode }) => (
  <span className="aov-mkb-pair">
    <span data-gone="">{from}</span>
    <svg viewBox="0 0 16 16" aria-hidden="true">
      <path d="M2.5 8h11M9 3.5 13.5 8 9 12.5" />
    </svg>
    {to}
  </span>
)

/** One item of the build: what it does and why this hero wants it, who buys it, and what to buy instead. */
function Reason({
  id,
  order,
  suit,
  hero,
  items,
  made,
  notes,
  names,
  icon,
  locale,
}: ReasonsProps & { id: string; order: number; suit?: string; locale: string }) {
  const text = localeText(locale)
  const pick = pickOf(made, id)
  const note = notes.get(id)
  const role = roleIn(made, id, notes)
  const told = [whatItDoes(note, locale), suit].filter(Boolean).join(" ")
  const choices = pick ? choicesFor(pick, items, locale) : []
  return (
    <li className="aov-mkb-row">
      {icon(id)}
      <div className="aov-mkb-words">
        <p className="aov-mkb-name">
          {order}. {names.item(id)}
          {note?.fresh && <Fresh locale={locale} />}
          {role && (
            <span className="aov-mkb-role" data-role={role}>
              {roleWords(role, locale)}
            </span>
          )}
        </p>
        {told && <p>{told}</p>}
        <p className="aov-mkb-habit">
          {pick
            ? habitText(pick, order, hero, names, locale)
            : text("Người duyệt chọn món này thay cho máy.", "Chosen by an editor instead of the machine.")}
        </p>
      </div>
      {choices.length > 0 && (
        <dl className="aov-mkb-choices">
          {choices.map(({ choice, words, items: others }) => (
            <div key={choice}>
              <dt>{words}</dt>
              {others.map((other) => (
                <dd key={other}>
                  {icon(other, true)}
                  <span>
                    {names.item(other)}
                    {notes.get(other)?.fresh && <Fresh locale={locale} />}
                  </span>
                </dd>
              ))}
            </div>
          ))}
        </dl>
      )}
    </li>
  )
}

/** What the machine worked out for each item it chose, for a reader who asks. */
function Numbers({ items, made, names, locale }: Pick<ReasonsProps, "items" | "made" | "names"> & { locale: string }) {
  const text = localeText(locale)
  const picks = items.flatMap((id) => pickOf(made, id) ?? [])
  if (!picks.length) return null
  return (
    <details className="aov-mkb-numbers">
      <summary>{text("Xem con số của từng món", "See the numbers")}</summary>
      <table>
        <thead>
          <tr>
            <th scope="col">{text("Món", "Item")}</th>
            <th scope="col">{text("Sát thương thêm", "Damage added")}</th>
            <th scope="col">{text("Độ trâu thêm", "Toughness added")}</th>
            <th scope="col">{text("Build đã mua", "Builds with it")}</th>
          </tr>
        </thead>
        <tbody>
          {picks.map((pick) => (
            <tr key={pick.itemId}>
              <th scope="row">{names.item(pick.itemId)}</th>
              <td>{shiftText(pick.damage)}</td>
              <td>{shiftText(pick.toughness)}</td>
              <td>{pick.fresh || !pick.ownTotal ? "–" : `${pick.ownCount}/${pick.ownTotal}`}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p>
        {text(
          "Tính trong một trận đánh 10 giây, so với lúc chưa mua món đó.",
          "Worked out over a ten-second fight, against the build before the item is bought.",
        )}
      </p>
    </details>
  )
}
