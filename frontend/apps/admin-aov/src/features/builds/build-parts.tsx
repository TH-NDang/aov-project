import type { ReactNode } from "react"
import { EntityReferencePopover } from "@aov/ui/components/entity-reference-popover"
import { ArcanaPagePeek } from "@aov/ui/components/arcana-page-card"
import { GearReferenceIcon } from "@aov/ui/components/gear-reference-icon"
import { arcanaPageLevel, arcanaPageTotals } from "@aov/ui/lib/arcana-totals"
import { BUILD_PART_NAMES, enchantmentBranches } from "@aov/ui/lib/hero-builds"
import { cn } from "@aov/ui/lib/utils"
import { referenceName, type BuildKind, type BuildReferences } from "./build-references"
import type { BuildDraft } from "./builds-model"

type Parts = Pick<BuildDraft, "items" | "enchantments" | "arcana" | "spellId">

/**
 * One item, enchantment, arcana or spell as the Wiki shows it, in its socket: its icon opens the same card as a mention
 * does. A slot the capture could not read stays an empty socket with "?", so a missing part is plain to see.
 */
function Piece({
  kind,
  id,
  references,
  order,
}: {
  kind: BuildKind
  id: string | null
  references: BuildReferences
  /** The item's place in the buying order, cut into the corner of its icon. */
  order?: number
}) {
  const entity = references.lookup(kind, id)
  const missing = id ? "Không còn trong danh mục" : "Chưa xác định"
  const piece = (
    <span className="relative inline-flex shrink-0">
      <GearReferenceIcon
        kind={kind}
        entity={entity}
        resolveIcon={references.resolveIcon}
        tone={kind === "enchantment" ? references.enchantmentTone(id) : undefined}
        mark="?"
        className={kind === "item" ? "size-11" : "size-10"}
      />
      {order !== undefined && (
        <span
          aria-hidden="true"
          className="absolute -top-1 -left-1 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-background px-1 type-label text-muted-foreground tabular-nums"
        >
          {order}
        </span>
      )}
    </span>
  )
  if (!entity)
    return (
      <span role="img" aria-label={order ? `Ô ${order}: ${missing}` : missing} title={missing} className="inline-flex">
        {piece}
      </span>
    )
  const name = referenceName(entity)
  return (
    <EntityReferencePopover
      entity={entity}
      locale="vi-VN"
      context="admin"
      resolveIcon={references.resolveIcon}
      label={name}
    >
      <button
        type="button"
        aria-label={order ? `${order}. ${name}` : name}
        className={cn(
          "inline-flex cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
          kind === "item" ? "rounded-md" : "rounded-full",
        )}
      >
        {piece}
      </button>
    </EntityReferencePopover>
  )
}

function Part({ name, children }: { name: string; children: ReactNode }) {
  return (
    <div className="grid min-w-0 content-start gap-1.5">
      <dt className="type-meta">{name}</dt>
      <dd className="flex flex-wrap items-center gap-1.5">{children}</dd>
    </div>
  )
}

/**
 * What a build is made of, laid out as on the Wiki's hero page: the items in buying order, the enchantments with the
 * main branch apart from the side slots, the arcana page when the hero's builds have one, and the spell by name.
 */
export function BuildParts({
  parts,
  references,
  withArcana,
}: {
  parts: Parts
  references: BuildReferences
  withArcana: boolean
}) {
  const enchantments = enchantmentBranches(parts.enchantments.map((id, index) => ({ slot: index + 1, id })))
  const spell = references.lookup("spell", parts.spellId)
  const arcanaPage = parts.arcana.flatMap((entry) =>
    entry.arcanaId ? [{ id: entry.arcanaId, count: entry.quantity }] : [],
  )
  return (
    <dl className="flex flex-wrap gap-x-6 gap-y-3">
      <Part name={BUILD_PART_NAMES.items[0]}>
        {parts.items.map((id, index) => (
          <Piece key={index} kind="item" id={id} references={references} order={index + 1} />
        ))}
      </Part>
      <Part name={BUILD_PART_NAMES.enchantments[0]}>
        {enchantments.main.map(({ slot, id }) => (
          <Piece key={slot} kind="enchantment" id={id} references={references} />
        ))}
        <span className="mx-1 h-7 w-px bg-border" aria-hidden="true" />
        {enchantments.side.map(({ slot, id }) => (
          <Piece key={slot} kind="enchantment" id={id} references={references} />
        ))}
      </Part>
      {withArcana && (
        <Part name={BUILD_PART_NAMES.arcana[0]}>
          {parts.arcana.length ? (
            <>
              {/* The page's level ring, as in the game; the page's card shows on hover or a press, and each stone in it
                  opens the same card as the pieces of the build. */}
              <ArcanaPagePeek
                level={arcanaPageLevel(arcanaPage, (id) => references.arcana(id)?.tier)}
                totals={arcanaPageTotals(arcanaPage, (id) => references.arcana(id)?.stats)}
                pieces={arcanaPage.map(({ id, count }) => {
                  const entity = references.lookup("arcana", id)
                  return {
                    key: id,
                    name: entity ? referenceName(entity) : "Không còn trong danh mục",
                    entity,
                    count,
                    stats: references.arcana(id)?.stats,
                  }
                })}
                resolveIcon={references.resolveIcon}
                peek={(piece, face) =>
                  piece.entity ? (
                    <EntityReferencePopover
                      entity={piece.entity}
                      locale="vi-VN"
                      context="admin"
                      resolveIcon={references.resolveIcon}
                      label={piece.name}
                    >
                      <button
                        type="button"
                        aria-label={`${piece.name} ×${piece.count}`}
                        className="inline-flex cursor-pointer rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                      >
                        {face}
                      </button>
                    </EntityReferencePopover>
                  ) : null
                }
                locale="vi-VN"
                className="self-start [--aov-arcana-ring-size:42px]"
              />
              {parts.arcana.map((entry, index) => (
                <span key={index} className="inline-flex flex-col items-center gap-px self-start">
                  <Piece kind="arcana" id={entry.arcanaId} references={references} />
                  <span className="type-meta leading-none tabular-nums">×{entry.quantity}</span>
                </span>
              ))}
            </>
          ) : (
            <span className="type-meta">Chưa có bảng ngọc</span>
          )}
        </Part>
      )}
      <Part name={BUILD_PART_NAMES.spell[0]}>
        <Piece kind="spell" id={parts.spellId} references={references} />
        <span className="text-sm font-medium">{parts.spellId ? referenceName(spell) : "Chưa xác định"}</span>
      </Part>
    </dl>
  )
}
