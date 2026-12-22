import { useMemo, useState, type ReactNode } from "react"
import { useQuery } from "@tanstack/react-query"
import { Check, Search } from "lucide-react"
import type { EntityIconResolver } from "@aov/ui/components/entity-reference-icon"
import { GearReferenceIcon } from "@aov/ui/components/gear-reference-icon"
import { Input } from "@aov/ui/components/input"
import { Popover, PopoverContent, PopoverTrigger } from "@aov/ui/components/popover"
import { foldEntitySearch, referenceTranslation, type EntityReference } from "@aov/ui/lib/entity-rich-text"
import { ARCANA_PAGE_TIER } from "@aov/ui/lib/arcana-page"
import type { ArcanaStat } from "@aov/ui/lib/arcana-totals"
import { enchantmentBranchColor } from "@aov/ui/lib/enchantment-colors"
import { cn } from "@aov/ui/lib/utils"
import { backendRequest } from "@/app/auth/session"
import { defaultRulesetId } from "@/lib/default-ruleset"
import { useContentLocale } from "@/features/publishing/api/publication-overview"
import { createPublishingApi, publishingKeys } from "@/lib/api/publishing-api"
import { useReferenceCatalog } from "@/features/terminology/catalog"
import { useWarehouseCatalog, useWarehouseMetadata } from "@/features/warehouse/api/warehouse-api"

export type BuildKind = "item" | "enchantment" | "arcana" | "spell"

const KINDS: BuildKind[] = ["item", "enchantment", "arcana", "spell"]

export interface BuildReferences {
  lookup: (kind: BuildKind, id: string | null | undefined) => EntityReference | undefined
  options: Record<BuildKind, EntityReference[]>
  resolveIcon?: EntityIconResolver
  /** Whether an arcana may go on a build's page: only tier III does. Every arcana passes until the tiers have loaded. */
  onArcanaPage: (entity: EntityReference) => boolean
  /** The tier, color and stats of an arcana, once the arcana warehouse has loaded. */
  arcana: (
    id: string | null | undefined,
  ) => { tier: number | null | undefined; color: string; statKeys: string[]; stats: ArcanaStat[] } | undefined
  /** Whether the arcana warehouse has loaded, so an arcana without a color is one the warehouse does not color. */
  arcanaLoaded: boolean
  /** The shop group of an item, the item category code the build rules read, once the item warehouse has loaded. */
  itemGroup: (id: string | null | undefined) => string | null
  /** The colour of an enchantment's branch, which rims its icon as in the game, once the warehouse has loaded. */
  enchantmentTone: (id: string | null | undefined) => string | undefined
}

export const referenceName = (entity: EntityReference | undefined, fallback = "Chưa xác định") =>
  (entity && referenceTranslation(entity, "vi-VN")?.name) || fallback

const publishing = createPublishingApi(backendRequest)

/**
 * What the build rules and icons read of the warehouse, by identifier: each arcana's tier, color and stat keys, each
 * item's shop group and each enchantment's branch colour. Each map is undefined until its warehouse has loaded.
 */
function useBuildFacts() {
  const locale = useContentLocale()
  const rulesets = useQuery({ queryKey: publishingKeys.rulesets, queryFn: publishing.rulesets, staleTime: 60000 })
  const ruleset = defaultRulesetId(rulesets.data)
  const arcana = useWarehouseCatalog("arcana", ruleset, locale)
  const items = useWarehouseCatalog("items", ruleset, locale)
  const enchantments = useWarehouseCatalog("enchantments", ruleset, locale)
  const branches = useWarehouseMetadata("enchantments")
  return useMemo(
    () => ({
      arcana: arcana.data
        ? new Map(
            arcana.data.map((entry) => [
              entry.id,
              {
                tier: entry.content.tier,
                color: entry.content.color,
                statKeys: entry.content.stats.map((stat) => stat.key),
                stats: entry.content.stats.map(({ key, value, unit }) => ({ key, value, unit: unit ?? null })),
              },
            ]),
          )
        : undefined,
      items: items.data
        ? new Map(items.data.map((entry) => [entry.id, entry.content.categoryCode ?? null]))
        : undefined,
      tones: enchantments.data
        ? new Map(
            enchantments.data.flatMap((entry) => {
              const code = entry.content.branchCode
              if (!code) return []
              const color = branches.data?.find((branch) => branch.code === code)?.color ?? null
              return [[entry.id, enchantmentBranchColor({ code, color })] as const]
            }),
          )
        : undefined,
    }),
    [arcana.data, items.data, enchantments.data, branches.data],
  )
}

/** Items, enchantments, arcana and spells of the Wiki, from the shared reference catalog, by kind and identifier. */
export function useBuildReferences(): BuildReferences {
  const { entities, resolveIcon } = useReferenceCatalog()
  const facts = useBuildFacts()
  return useMemo(() => {
    const byKey = new Map<string, EntityReference>()
    const options = Object.fromEntries(KINDS.map((kind) => [kind, [] as EntityReference[]])) as Record<
      BuildKind,
      EntityReference[]
    >
    for (const entity of entities)
      if ((KINDS as string[]).includes(entity.kind)) {
        byKey.set(`${entity.kind}:${entity.id}`, entity)
        options[entity.kind as BuildKind].push(entity)
      }
    for (const kind of KINDS) options[kind].sort((a, b) => referenceName(a).localeCompare(referenceName(b), "vi"))
    return {
      lookup: (kind, id) => (id ? byKey.get(`${kind}:${id}`) : undefined),
      options,
      resolveIcon,
      onArcanaPage: (entity) => !facts.arcana || facts.arcana.get(entity.id)?.tier === ARCANA_PAGE_TIER,
      arcana: (id) => (id ? facts.arcana?.get(id) : undefined),
      arcanaLoaded: !!facts.arcana,
      itemGroup: (id) => (id ? (facts.items?.get(id) ?? null) : null),
      enchantmentTone: (id) => (id ? facts.tones?.get(id) : undefined),
    }
  }, [entities, resolveIcon, facts])
}

/** One reference icon in its socket, with its name as the tooltip; an empty slot shows an empty socket with "?". */
export function ReferenceIcon({
  kind,
  id,
  references,
  className = "size-10",
}: {
  kind: BuildKind
  id: string | null | undefined
  references: BuildReferences
  className?: string
}) {
  const entity = references.lookup(kind, id)
  const name = entity ? referenceName(entity) : id ? "Không còn trong danh mục" : "Chưa xác định"
  return (
    <span title={name} className="inline-flex shrink-0">
      <GearReferenceIcon
        kind={kind}
        entity={entity}
        resolveIcon={references.resolveIcon}
        tone={kind === "enchantment" ? references.enchantmentTone(id) : undefined}
        mark="?"
        className={className}
      />
      <span className="sr-only">{name}</span>
    </span>
  )
}

/** A searchable list of one kind of reference; picking one closes the list. */
export function ReferencePicker({
  kind,
  value,
  references,
  label,
  onChange,
  filter,
  trigger,
  order,
}: {
  kind: BuildKind
  value: string | null
  references: BuildReferences
  label: string
  onChange: (id: string | null) => void
  filter?: (entity: EntityReference) => boolean
  /** What the button shows in place of the chosen reference's icon, such as an "add" sign. */
  trigger?: ReactNode
  /** The order of the list, where it is not by name, such as arcana that look alike side by side. */
  order?: (a: EntityReference, b: EntityReference) => number
}) {
  const [open, setOpen] = useState(false)
  const [search, setSearch] = useState("")
  const query = foldEntitySearch(search.trim())
  const found = references.options[kind].filter(
    (entity) =>
      (!filter || filter(entity) || entity.id === value) &&
      (!query || foldEntitySearch(`${referenceName(entity)} ${entity.id}`).includes(query)),
  )
  const shown = order ? [...found].sort(order) : found
  const selected = references.lookup(kind, value)
  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        setOpen(next)
        if (!next) setSearch("")
      }}
    >
      <PopoverTrigger asChild>
        <button
          type="button"
          className={cn(
            // No padding: the socket's rim lights up under the pointer and the focus ring draws outside it, so a picker
            // takes the same room as the icon it replaces and a row of six still fits on one line while editing.
            "inline-flex outline-none ring-offset-1 ring-offset-background focus-visible:ring-2 focus-visible:ring-ring",
            kind === "item" ? "rounded-md" : "rounded-full",
          )}
          aria-label={trigger ? label : `${label}: ${referenceName(selected)}`}
          title={trigger ? label : `${label}: ${referenceName(selected)}`}
        >
          {trigger ?? <ReferenceIcon kind={kind} id={value} references={references} />}
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-80 p-2" align="start">
        <label className="relative block">
          <Search className="pointer-events-none absolute left-2 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            autoFocus
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder={`Tìm ${label.toLocaleLowerCase("vi")}…`}
            aria-label={`Tìm ${label.toLocaleLowerCase("vi")}`}
            className="pl-8"
          />
        </label>
        <ul className="mt-2 max-h-72 overflow-y-auto" role="listbox" aria-label={label}>
          {value && (
            <li>
              <button
                type="button"
                className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left type-body text-muted-foreground hover:bg-muted"
                onClick={() => {
                  onChange(null)
                  setOpen(false)
                }}
              >
                Bỏ trống ô này
              </button>
            </li>
          )}
          {shown.map((entity) => (
            <li key={entity.id}>
              <button
                type="button"
                role="option"
                aria-selected={entity.id === value}
                className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left type-body hover:bg-muted"
                onClick={() => {
                  onChange(entity.id)
                  setOpen(false)
                  setSearch("")
                }}
              >
                <GearReferenceIcon
                  kind={kind}
                  entity={entity}
                  resolveIcon={references.resolveIcon}
                  tone={kind === "enchantment" ? references.enchantmentTone(entity.id) : undefined}
                  defer
                  lit={entity.id === value}
                  className="size-8"
                />
                <span className="min-w-0 flex-1 truncate">{referenceName(entity)}</span>
                {entity.id === value && <Check className="size-4" aria-hidden="true" />}
              </button>
            </li>
          ))}
          {!shown.length && <li className="px-2 py-1.5 type-body text-muted-foreground">Không có kết quả.</li>}
        </ul>
      </PopoverContent>
    </Popover>
  )
}
