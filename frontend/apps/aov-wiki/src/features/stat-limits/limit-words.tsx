import { createContext, use, useMemo } from "react"
import { useQuery } from "@tanstack/react-query"
import { EntityRichText } from "@aov/ui/components/entity-rich-text"
import { createEntityIndex } from "@aov/ui/lib/entity-rich-text"
import { useWikiContext, useWikiText } from "../../context/wiki-context"
import { heroCatalogQuery, type HeroListItem } from "../../lib/hero-api"
import { currentScope } from "../../lib/hero-forms"
import { namesIn, type NamedPiece } from "../../lib/stat-limits/piece-names"
import type { LimitLine } from "../../lib/stat-limits/stat-limits"
import { useWikiReferences } from "../../lib/use-wiki-references"
import { warehouseCatalogQuery } from "../../lib/warehouse-api"
import { warehouseName, type PublishedWarehouseRecord } from "../../lib/warehouse-types"
import "./limit-words.css"

export type PublishedItem = Extract<PublishedWarehouseRecord, { kind: "items" }>

/** What the page's lines and lists read of the catalog of today. */
export interface LimitCatalog {
  items: readonly PublishedItem[]
  heroes: ReadonlyMap<string, HeroListItem>
  /** Items and heroes by `item:code` and `hero:code`. */
  pieces: ReadonlyMap<string, NamedPiece>
  /** What the names in the lines open. */
  index: ReturnType<typeof createEntityIndex>
}

export const LimitCatalogContext = createContext<LimitCatalog | null>(null)

export function useLimitCatalog() {
  const catalog = use(LimitCatalogContext)
  if (!catalog) throw new Error("LimitCatalogContext is required.")
  return catalog
}

/** The items and heroes the page names, in the reader's language. */
export function useLimitCatalogQuery() {
  const scope = useWikiContext()
  const { locale } = scope
  const today = currentScope(scope)
  const items = useQuery(warehouseCatalogQuery("items", today))
  const heroes = useQuery(heroCatalogQuery(today))
  // Without the references the names still stand in the lines, they only open nothing.
  const references = useWikiReferences(scope)
  const catalog = useMemo((): LimitCatalog | undefined => {
    if (!items.data || !heroes.data) return undefined
    const sold = items.data.filter((item): item is PublishedItem => item.kind === "items")
    const index = createEntityIndex(references.data?.entities ?? [], locale, references.data?.fallbackLocale ?? "vi-VN")
    const piece = (kind: "item" | "hero", code: string, id: string, name: string) =>
      [`${kind}:${code}`, { name, id: index.byId.has(`${kind}:${id}`) ? id : undefined }] as const
    return {
      items: sold,
      heroes: new Map(heroes.data.items.map((hero) => [hero.code, hero])),
      pieces: new Map([
        ...sold.map((item) => piece("item", item.code, item.id, warehouseName(item, locale))),
        ...heroes.data.items.map((hero) => piece("hero", hero.code, hero.id, hero.name)),
      ]),
      index,
    }
  }, [items.data, heroes.data, references.data, locale])
  return {
    catalog,
    failed: !catalog && (items.isError || heroes.isError),
    retry: () => {
      for (const query of [items, heroes]) if (query.isError) void query.refetch()
    },
  }
}

/** A line with its items and heroes as names that open their cards, and how it is known where it was not tried. */
export function LimitWords({ line }: { line: LimitLine }) {
  const { locale } = useWikiContext()
  const text = useWikiText()
  const { pieces, index } = useLimitCatalog()
  return (
    <span className="wiki-limit-words">
      <EntityRichText
        text={namesIn(text(...line.words), pieces)}
        index={index}
        locale={locale}
        autoRecognize={false}
        context="wiki"
      />
      {line.proof && (
        <>
          {" "}
          <ProofMark proof={line.proof} />
        </>
      )}
    </span>
  )
}

/** How a line is known that was not tried in the game, or only once. */
export function ProofMark({ proof }: { proof: NonNullable<LimitLine["proof"]> }) {
  const text = useWikiText()
  const words: Readonly<Record<typeof proof, string>> = {
    once: text("mới thử một lần", "tried once"),
    written: text("theo chữ trong game", "as the game writes it"),
    told: text("theo nguồn khác", "from other sources"),
    reasoned: text("suy luận", "reasoned"),
  }
  return <small className="wiki-limit-proof">{words[proof]}</small>
}
