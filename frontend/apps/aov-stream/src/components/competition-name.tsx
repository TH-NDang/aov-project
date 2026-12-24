import type { ReactNode } from "react"
import type { CompetitionView } from "@aov/community-contracts"
import { nameTag } from "../lib/name-tag"
import { circuitShortName } from "../lib/season-name"
import { useCompetitionCircuit } from "../lib/use-competition-circuit"
import { useStreamLocale } from "./stream-locale"
import { TwoLengthName } from "./two-length-name"

type Look = {
  /** Keeps the whole name and its tag on a phone too, for the title of the competition's own page or glance. */
  whole?: boolean
  /** Leaves the tag out where the competition is told in passing, in a sentence or on a small line. */
  bare?: boolean
  /** Writes the words of the name in a way of its own, such as with links in them. */
  write?: (words: string) => ReactNode
}

/**
 * A competition's name. A wide screen writes the whole name with its circuit's short name beside it as a tag, a phone
 * the short name alone ("AIC 2026"), where the whole one would take three lines. Every place that writes a
 * competition's name writes it through this; the source rules catch a `tournament.name` written in markup.
 */
export function CompetitionName({ view, ...look }: { view: CompetitionView } & Look) {
  const { tournament, circuit } = view.content
  return <CircuitCompetitionName name={tournament.name} circuit={circuit} {...look} />
}

/** The same for a competition known by its name alone, or with its id where it is published here. */
export function RecordedCompetitionName({ name, id, ...look }: { name: string; id?: string | null } & Look) {
  return <CircuitCompetitionName name={name} circuit={useCompetitionCircuit(name, id)} {...look} />
}

/** The same for a name that comes with its circuit, such as the competition at the other end of a way in. */
export function CircuitCompetitionName({
  name,
  circuit,
  whole,
  bare,
  write,
}: { name: string; circuit: { name: string; shortName?: string | null } | null | undefined } & Look) {
  const { eventName } = useStreamLocale()
  const words = eventName(name)
  const short = eventName(circuitShortName(name, circuit))
  return (
    <TwoLengthName
      name={words}
      short={short}
      tag={bare || short === words || !circuit?.shortName ? null : nameTag(words, eventName(circuit.shortName))}
      whole={whole}
      write={write}
    />
  )
}
