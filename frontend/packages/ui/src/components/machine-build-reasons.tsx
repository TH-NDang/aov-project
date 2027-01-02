import type { ReactNode } from "react"
import { localeText } from "@aov/ui/lib/locale-text"
import {
  habitText,
  openSwaps,
  openTrials,
  opponentWords,
  pickOf,
  runnerText,
  sourceText,
  swapText,
  trialText,
  type MachineNames,
  type MachinePick,
  type MachineTrial,
  type MadeBuild,
} from "@aov/ui/lib/machine-build"
import "./machine-build-reasons.css"

/**
 * Why each item of a machine build is in it, what to change against one kind of enemy team, and what is worth a try
 * (ADR-103). `icon` draws an item, with its card where the app has one; `onTake` offers to put a trial in the build.
 */
export function MachineBuildReasons({
  items,
  made,
  names,
  icon,
  locale = "vi-VN",
  onTake,
  heading: Heading = "h3",
}: {
  /** The build as it stands, in buying order. */
  items: readonly string[]
  made: MadeBuild
  names: MachineNames
  icon: (itemId: string) => ReactNode
  locale?: string
  onTake?: (trial: MachineTrial) => void
  heading?: "h2" | "h3" | "h4"
}) {
  const text = localeText(locale)
  const swaps = openSwaps(items, made)
  const trials = openTrials(items, made)
  return (
    <div className="aov-mkb">
      <section>
        <Heading className="aov-mkb-title">{text("Vì sao chọn từng món", "Why each item")}</Heading>
        <ol className="aov-mkb-list">
          {items.map((id, slot) => (
            <li key={`${slot}-${id}`} className="aov-mkb-row">
              {icon(id)}
              <Reason order={slot + 1} id={id} pick={pickOf(made, id)} names={names} locale={locale} />
            </li>
          ))}
        </ol>
      </section>
      {swaps.length > 0 && (
        <section>
          <Heading className="aov-mkb-title">{text("Đổi món khi gặp", "What to change against")}</Heading>
          <ul className="aov-mkb-list">
            {swaps.map((swap) => (
              <li key={`${swap.against}-${swap.in}`} className="aov-mkb-row">
                {icon(swap.in)}
                <div className="aov-mkb-words">
                  <p className="aov-mkb-name">{opponentWords(swap.against, locale)}</p>
                  <p>{swapText(swap, names, locale)}</p>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
      {trials.length > 0 && (
        <section>
          <Heading className="aov-mkb-title">
            {text("Món mới hoặc vừa đổi đáng thử", "New or changed items worth a try")}
          </Heading>
          <ul className="aov-mkb-list">
            {trials.map((trial) => (
              <li key={trial.itemId} className="aov-mkb-row">
                {icon(trial.itemId)}
                <div className="aov-mkb-words">
                  <p className="aov-mkb-name">{names.item(trial.itemId)}</p>
                  <p>{trialText(trial, names, locale)}</p>
                </div>
                {onTake && (
                  <button type="button" className="aov-mkb-take" onClick={() => onTake(trial)}>
                    {text("Đổi vào build", "Put in the build")}
                  </button>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}

function Reason({
  order,
  id,
  pick,
  names,
  locale,
}: {
  order: number
  id: string
  pick: MachinePick | undefined
  names: MachineNames
  locale: string
}) {
  const text = localeText(locale)
  const name = (
    <p className="aov-mkb-name">
      {order}. {names.item(id)}
    </p>
  )
  if (!pick)
    return (
      <div className="aov-mkb-words">
        {name}
        <p>{text("Người duyệt chọn món này thay cho máy.", "Chosen by an editor instead of the machine.")}</p>
      </div>
    )
  const more = [sourceText(pick, locale), runnerText(pick, names, locale)].filter(Boolean).join(" ")
  return (
    <>
      <div className="aov-mkb-words">
        {name}
        <p>{habitText(pick, names, locale)}</p>
        {more && <p>{more}</p>}
      </div>
      <dl className="aov-mkb-gains">
        <Gain label={text("Sát thương", "Damage")} percent={pick.damage} />
        <Gain label={text("Độ trâu", "Toughness")} percent={pick.toughness} />
      </dl>
    </>
  )
}

/** How much one item adds when it is bought, with a bar that stops at half as much again. */
function Gain({ label, percent }: { label: string; percent: number }) {
  return (
    <div>
      <dt>{label}</dt>
      <dd>
        {percent > 0 ? "+" : percent < 0 ? "−" : ""}
        {Math.abs(percent)}%
      </dd>
      <span aria-hidden="true" style={{ inlineSize: `${Math.min(Math.max(percent, 0) * 2, 100)}%` }} />
    </div>
  )
}
