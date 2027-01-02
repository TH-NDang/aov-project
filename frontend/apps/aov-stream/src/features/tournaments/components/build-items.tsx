import type { Catalog } from "@aov/community-contracts"
import { MetaFacts } from "@aov/ui/components/meta-facts"
import { useStreamLocale } from "../../../components/stream-locale"
import { Tip } from "../../../components/stream-tip"
import { pathPhases, type BuiltItem, type PathStep } from "../../../lib/build-view"
import { PHASE_WORDS, pathNotes, replacedWords } from "../../../lib/build-words"
import { clock, referenceName, UNKNOWN_REFERENCE } from "../../../lib/tournament-model"
import { ReferenceArt } from "./reference-art"
import "./build-items.css"

/** The items a player held, each with its name, when it was bought and what it took the place of. */
export function HeldItems({ catalog, held }: { catalog: Catalog; held: BuiltItem[] }) {
  const { text } = useStreamLocale()
  return (
    <ul className="tn-held">
      {held.map((built, at) => (
        <li key={at}>
          <ReferenceArt catalog={catalog} kind="items" selection={built.item} />
          <span>
            <b>{referenceName(catalog, "items", built.item, text(...UNKNOWN_REFERENCE))}</b>
            <MetaFacts
              className="tn-held-facts"
              facts={[
                built.atSeconds != null && { key: "time", value: <time>{clock(built.atSeconds)}</time> },
                { key: "replaced", value: replacedWords(built, catalog, text) },
                built.protective && { key: "protective", value: text("bảo hộ", "protective") },
              ]}
            />
          </span>
        </li>
      ))}
    </ul>
  )
}

/** One item of the order: its picture over its time; pointed at or tapped, its name and what became of it. */
function Bought({ catalog, step }: { catalog: Catalog; step: PathStep }) {
  const { text } = useStreamLocale()
  const { tier, fate, lineage } = pathNotes(step, catalog, text)
  const notes = [tier, step.protective && text("bảo hộ", "protective"), fate, lineage].filter(Boolean).join(", ")
  return (
    <li data-gone={step.fate !== "HELD" || undefined}>
      <Tip label={referenceName(catalog, "items", step.item, text(...UNKNOWN_REFERENCE))} line={notes}>
        <span className="tn-order-item">
          <ReferenceArt catalog={catalog} kind="items" selection={step.item} told />
        </span>
      </Tip>
      {notes && <span className="sr-only">{notes}</span>}
      {step.atSeconds != null && <time>{clock(step.atSeconds)}</time>}
    </li>
  )
}

/**
 * Every item in the order it was bought, by the part of the game. Those the player kept stand in their colours, those
 * given up on the way are grey.
 */
export function BuildOrder({ catalog, path }: { catalog: Catalog; path: PathStep[] }) {
  const { text } = useStreamLocale()
  const gone = path.some((step) => step.fate !== "HELD")
  return (
    <div className="tn-order">
      <h4>
        {text("Thứ tự mua", "Buying order")}
        {gone && (
          <small>{text("món xám đã bán hoặc ghép lên món khác", "grey ones were sold or built into another")}</small>
        )}
      </h4>
      {pathPhases(path).map(({ phase, steps }) => (
        <div key={phase ?? "all"}>
          {phase && (
            <p>
              <b>{text(...PHASE_WORDS[phase].name)}</b>
              <small>{text(...PHASE_WORDS[phase].span)}</small>
            </p>
          )}
          <ol>
            {steps.map((step, at) => (
              <Bought key={at} catalog={catalog} step={step} />
            ))}
          </ol>
        </div>
      ))}
    </div>
  )
}
