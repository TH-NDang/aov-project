import { useMemo } from "react"
import { useQuery } from "@tanstack/react-query"
import { EntityReferencePopover } from "@aov/ui/components/entity-reference-popover"
import { gearKindOf } from "@aov/ui/components/gear-frame"
import { GearReferenceIcon } from "@aov/ui/components/gear-reference-icon"
import type { ArcanaStatsOf } from "@aov/ui/lib/arcana-totals"
import {
  createEntityIndex,
  referenceTranslation,
  type EntityKind,
  type EntityReference,
} from "@aov/ui/lib/entity-rich-text"
import { useWikiContext } from "../../../context/wiki-context"
import { useBranchTone } from "../../../lib/use-branch-tone"
import { warehouseCatalogQuery } from "../../../lib/warehouse-api"
import { wikiReferencesQuery } from "../../../lib/wiki-references"
import "./usual-piece.css"

/** What draws the pieces of a build: their names and icons, and what the armory knows of them. */
export interface PieceFacts {
  entities: Map<string, EntityReference>
  index: ReturnType<typeof createEntityIndex>
  /** The branch colour of each enchantment, by identifier, which rims its icon as in the game. */
  tones: Map<string, string>
  arcana: { stats: ArcanaStatsOf; tier: (id: string) => number | null | undefined }
}

/** The facts of every piece at the version being read. */
export function usePieceFacts(): PieceFacts {
  const scope = useWikiContext()
  const { locale } = scope
  const references = useQuery(wikiReferencesQuery(scope))
  const enchantments = useQuery(warehouseCatalogQuery("enchantments", scope))
  const arcana = useQuery(warehouseCatalogQuery("arcana", scope))
  const branchTone = useBranchTone()

  return useMemo<PieceFacts>(() => {
    const entities = references.data?.entities ?? []
    const stones = new Map(
      (arcana.data ?? []).flatMap((entry) => (entry.kind === "arcana" ? [[entry.id, entry.content] as const] : [])),
    )
    return {
      entities: new Map(entities.map((entity) => [`${entity.kind}:${entity.id}`, entity])),
      index: createEntityIndex(entities, locale, references.data?.fallbackLocale ?? "vi-VN"),
      tones: new Map(
        (enchantments.data ?? []).flatMap((entry) => {
          const tone = entry.kind === "enchantments" ? branchTone(entry.content.branchCode) : undefined
          return tone ? [[entry.id, tone] as const] : []
        }),
      ),
      arcana: { stats: (id) => stones.get(id)?.stats ?? undefined, tier: (id) => stones.get(id)?.tier },
    }
  }, [references.data, enchantments.data, arcana.data, branchTone, locale])
}

/** One item, enchantment, arcana or talent in its socket: its icon opens the same card as a mention in Wiki text. */
export function Piece({
  kind,
  id,
  facts,
  small,
}: {
  kind: EntityKind
  id: string
  facts: PieceFacts
  small?: boolean
}) {
  const { locale } = useWikiContext()
  const entity = facts.entities.get(`${kind}:${id}`)
  const icon = (
    <GearReferenceIcon
      kind={gearKindOf(kind) ?? "item"}
      entity={entity}
      tone={facts.tones.get(id)}
      className="wiki-usual-icon"
    />
  )
  if (!entity) return <span data-small={small || undefined}>{icon}</span>
  const name = referenceTranslation(entity, locale)?.name ?? ""
  return (
    <EntityReferencePopover entity={entity} locale={locale} context="wiki" index={facts.index} label={name}>
      <button
        type="button"
        className="wiki-usual-piece"
        data-round={kind !== "item" || undefined}
        data-small={small || undefined}
        aria-label={name}
      >
        {icon}
      </button>
    </EntityReferencePopover>
  )
}
