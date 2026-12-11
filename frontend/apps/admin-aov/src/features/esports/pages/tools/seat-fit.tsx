import type { Catalog, Participant, Reference, Selection } from "@aov/community-contracts"
import { BuildFitNotes } from "@aov/ui/components/build-fit-notes"
import { useKeptFits } from "@aov/ui/hooks/use-kept-fits"
import { buildFitWarnings } from "@aov/ui/lib/build-fit"
import { useBuildFit } from "@/features/builds/use-build-fit"
import { buildOf, endSlots, type ItemIndex } from "../../model/build"

const codeOf = (references: Reference[], selection: Selection | null | undefined) =>
  references.find((entry) => (selection?.id ? entry.id === selection.id : entry.name === selection?.name))?.code

/**
 * What looks out of place for the hero in what a player held at the end, their arcana and spell (ADR-054), under the
 * build board. Each warning can be kept as it is, in this browser.
 */
export function SeatFit({
  participant,
  duration,
  index,
  catalog,
  scope,
}: {
  participant: Participant
  duration?: number | null
  index: ItemIndex
  catalog: Catalog | null | undefined
  /** The game and seat the warnings belong to, so keeping one does not hide it for another player. */
  scope: string
}) {
  const fit = useBuildFit()
  const { kept, keep, showKept } = useKeptFits(scope)
  if (!fit.ready || !catalog) return null
  const held = endSlots(buildOf(participant, duration, index).steps, index)
  const warnings = buildFitWarnings({
    kit: fit.kit(codeOf(catalog.heroes, participant.hero)),
    items: held.map((step) => index.find(step.item)?.code),
    itemOf: fit.item,
    arcana: participant.arcana.entries.map((entry) => ({ code: codeOf(catalog.arcana, entry.selection) })),
    arcanaOf: fit.arcana,
    spellCode: codeOf(catalog.spells, participant.spell) ?? null,
  })
  return (
    <BuildFitNotes
      className="type-body"
      warnings={warnings}
      names={fit.names(participant.hero?.name ?? "")}
      kept={kept}
      onKeep={keep}
      onShowKept={showKept}
    />
  )
}
