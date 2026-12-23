import { useState } from "react"
import type { WarehouseKind } from "@aov/ui/lib/warehouse-content"
import { VERSION_STATES } from "@/components/version-sheet"
import { PublicSlugsPanel } from "@/features/public-slugs/public-slugs-panel"
import type { Variant } from "../../../publishing/api/publication-overview"
import { VersionFacts } from "../../../publishing/components/setup/version-facts"
import { isArchivedSpell } from "../../model/armory-check"
import { WIKI_KINDS } from "../../model/armory-kinds"
import type { ArmoryEntry } from "../../model/armory-list"
import { patchName } from "../history/patch-select"
import { WarehouseChangeHistory } from "../history/warehouse-change-history"
import { SpellRemovalHistory } from "../spells/spell-removal-history"
import { EntryPart } from "@/components/entry-part"
import { WarehouseNotes } from "./warehouse-notes"

/** Where the version on screen comes from, what the patches did to the entry, and its addresses on the Wiki. */
export function EntryHistory({
  kind,
  entry,
  variants,
  locale,
  canPublish,
  onNotes,
  onOpenRevision,
}: {
  kind: WarehouseKind
  entry: ArmoryEntry
  variants: readonly Variant[]
  locale: string
  canPublish: boolean
  /** None while the entry cannot be edited. */
  onNotes?: (notes: string | null) => void
  onOpenRevision: (revisionId: string) => void
}) {
  const [writing, setWriting] = useState(false)
  const { id, revision, content } = entry
  const patch = variants.find((variant) => variant.id === revision.effectiveFromPatchVariantId)
  return (
    <div className="grid gap-8">
      <section className="ent-part" aria-label="Phiên bản đang mở">
        <h2 className="type-section-title">Phiên bản đang mở</h2>
        <VersionFacts
          version={`Bản ${revision.revisionNo}, ${VERSION_STATES[revision.state]}`}
          cause={revision.cause}
          patch={patch ? patchName(patch.patchCode) : "Chưa rõ patch"}
        />
      </section>
      <EntryPart
        title="Ghi chú"
        editing={writing && !!onNotes}
        onEdit={onNotes && (() => setWriting(true))}
        onDone={() => setWriting(false)}
        form={() => <WarehouseNotes value={content.notes} onChange={(notes) => onNotes?.(notes)} />}
      >
        {content.notes ? (
          <WarehouseNotes value={content.notes} onChange={() => {}} disabled />
        ) : (
          <p className="type-meta">Chưa có ghi chú.</p>
        )}
      </EntryPart>
      <WarehouseChangeHistory
        kind={kind}
        onOpenRevision={onOpenRevision}
        entryId={id}
        rulesetId={revision.rulesetId}
        locale={locale}
        currentRevisionId={revision.id}
      />
      {isArchivedSpell(kind, entry) && (
        <SpellRemovalHistory
          id={id}
          revisionId={revision.id}
          rulesetId={revision.rulesetId}
          published={revision.state === "PUBLISHED"}
          canPublish={canPublish}
        />
      )}
      <PublicSlugsPanel kind={WIKI_KINDS[kind]} id={id} />
    </div>
  )
}
