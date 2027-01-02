import { localeText } from "@aov/ui/lib/locale-text"
import * as React from "react"
import { ArrowUpRight, ChevronLeft, X } from "lucide-react"
import {
  entityKindLabel,
  parseRichText,
  referenceTranslation,
  resolveEntityRoute,
  safeLinkUrl,
  type createEntityIndex,
  type EntityReference,
} from "../lib/entity-rich-text"
import { splitStatLines, type ItemStatLine } from "../lib/item-stat-lines"
import { skillReferenceContext } from "../lib/skill-reference-context"
import { EntityReferenceArtwork, type EntityIconResolver } from "./entity-reference-icon"
import { ReferenceMention } from "./reference-mention"
import { RichTextNodes, type RichTextReference } from "./rich-text-nodes"

/** What a card shows: an entry, with the words and the locale it was mentioned by. */
export type ReferenceCardEntry = {
  entity: EntityReference
  /** Name shown when the entity has no translation. */
  label?: string
  /** Locale the label was matched in; defaults to the best translation for the reader. */
  actualLocale?: string
}

export const referenceKey = ({ kind, id }: Pick<EntityReference, "kind" | "id">) => `${kind}:${id}`

/** Kinds the game draws round (an arcana, an enchantment, a spell), whose picture on the card is cut round to match. */
const ROUND_KINDS = new Set<string>(["arcana", "enchantment", "spell"])

/** The words of an entry in the reader's language, or in the closest one it has. */
export function entryText({ entity, label, actualLocale }: ReferenceCardEntry, locale: string, fallbackLocale: string) {
  // A reference nobody could resolve carries only a placeholder note, written in both languages.
  const matched =
    (entity.unresolved ? undefined : actualLocale) ??
    referenceTranslation(entity, locale, fallbackLocale)?.locale ??
    locale
  const translation = Array.isArray(entity.translations)
    ? entity.translations.find((entry) => entry.locale === matched)
    : undefined
  return { matched, name: translation?.name || label || entity.id, description: translation?.description }
}

/** The stats of an item, each figure before its name, above what the item does. */
export function ReferenceStats({ stats }: { stats: readonly ItemStatLine[] }) {
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-0.5 text-sm leading-6">
      {stats.map(({ amount, stat }) => (
        <li key={`${amount} ${stat}`}>
          <span className="font-semibold text-foreground tabular-nums">{amount}</span>{" "}
          <span className="text-muted-foreground">{stat}</span>
        </li>
      ))}
    </ul>
  )
}

/**
 * The inside of a reference card: artwork, kind, name, description and a link to the entry. Entries its description
 * names open in the same card, and `previous` is the one the reader came from.
 */
export function EntityReferenceCard({
  entry,
  previous,
  locale,
  fallbackLocale,
  context,
  index,
  resolveIcon,
  titleId,
  descriptionId,
  regionRef,
  onVisit,
  onBack,
  onClose,
}: {
  entry: ReferenceCardEntry
  previous?: ReferenceCardEntry
  locale: string
  fallbackLocale: string
  context: "admin" | "wiki"
  index: ReturnType<typeof createEntityIndex>
  resolveIcon?: EntityIconResolver
  titleId: string
  descriptionId: string
  regionRef: React.Ref<HTMLDivElement>
  onVisit: (node: RichTextReference) => void
  onBack: () => void
  onClose: () => void
}) {
  const { entity } = entry
  const { matched, name, description: written } = entryText(entry, locale, fallbackLocale)
  const skill = skillReferenceContext(entity, locale, matched)
  // The card's own words follow the screen: the Wiki reads in the page language, Admin stays Vietnamese for any content.
  const text = localeText(context === "wiki" ? locale : "vi-VN")
  const description = written || text("Chưa có mô tả cho mục này.", "No description for this entry yet.")
  const { stats, paragraphs } = React.useMemo(() => {
    const item = entity.kind === "item" ? splitStatLines(description) : { stats: [], effects: [description] }
    return {
      stats: item.stats,
      paragraphs: item.effects.map((effect) => parseRichText(effect, index, { autoRecognize: false })),
    }
  }, [entity.kind, description, index])
  const route = safeLinkUrl(resolveEntityRoute(entity, context, locale))
  const previousName = previous && entryText(previous, locale, fallbackLocale).name
  return (
    <>
      {previousName && (
        <button
          type="button"
          aria-label={text(`Quay lại ${previousName}`, `Back to ${previousName}`)}
          className="flex min-h-10 shrink-0 items-center gap-1 border-b px-3 text-left text-sm font-medium text-muted-foreground hover:bg-accent hover:text-foreground focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
          onClick={onBack}
        >
          <ChevronLeft className="size-4 shrink-0" aria-hidden="true" />
          {previousName}
        </button>
      )}
      <div className="flex shrink-0 items-start gap-3 border-b bg-muted/30 p-4">
        {ROUND_KINDS.has(entity.kind) ? (
          <span className="inline-flex size-11 shrink-0 overflow-hidden rounded-full">
            <EntityReferenceArtwork entity={entity} resolveIcon={resolveIcon} className="size-full" />
          </span>
        ) : (
          <EntityReferenceArtwork entity={entity} resolveIcon={resolveIcon} className="size-11 rounded-lg" />
        )}
        <div className="min-w-0 flex-1">
          <div className="mb-1 text-xs font-medium text-muted-foreground">
            {skill ? skill.ownerName : entityKindLabel(entity.kind, locale)}
          </div>
          <div id={titleId} className="font-semibold leading-snug">
            {name}
          </div>
          {skill?.detail && <div className="mt-1 text-xs text-muted-foreground">{skill.detail}</div>}
        </div>
        <button
          type="button"
          aria-label={text(`Đóng thông tin ${name}`, `Close ${name}`)}
          className="-mr-2 -mt-2 flex size-8 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-accent focus-visible:outline-2 focus-visible:outline-ring"
          onClick={onClose}
        >
          <X className="size-4" />
        </button>
      </div>
      <div
        ref={regionRef}
        role="region"
        aria-label={text(`Mô tả ${name}`, `About ${name}`)}
        tabIndex={0}
        className="max-h-96 min-h-12 space-y-3 overflow-y-auto overscroll-contain p-4 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
      >
        {skill && entity.iconSource === "LIBRARY" && (
          <div className="text-xs text-muted-foreground">
            {text("Ảnh tham khảo từ thư viện kỹ năng", "Reference picture from the ability library")}
          </div>
        )}
        {matched.toLowerCase() !== locale.toLowerCase() && (
          <div className="text-xs text-muted-foreground">
            {text("Ngôn ngữ dự phòng:", "Shown in")} {matched}
          </div>
        )}
        <div id={descriptionId} className="space-y-2">
          {stats.length > 0 && <ReferenceStats stats={stats} />}
          {paragraphs.map((nodes, at) => (
            <p key={at} className="whitespace-pre-wrap text-sm leading-6 text-muted-foreground">
              <RichTextNodes
                nodes={nodes}
                locale={locale}
                renderReference={(node, color) =>
                  // Its own name, or one nobody could resolve, has nothing more to open.
                  node.entity.unresolved || referenceKey(node.entity) === referenceKey(entity) ? (
                    node.label
                  ) : (
                    <ReferenceMention
                      node={node}
                      locale={locale}
                      color={color}
                      resolveIcon={resolveIcon}
                      data-reference={referenceKey(node.entity)}
                      onClick={(event) => {
                        if (event.currentTarget.ownerDocument.getSelection()?.isCollapsed !== false) onVisit(node)
                      }}
                    />
                  )
                }
              />
            </p>
          ))}
        </div>
      </div>
      {route && (
        <div className="shrink-0 border-t p-3">
          <a
            href={route}
            className="flex min-h-10 items-center justify-between gap-3 rounded-md border px-3 text-sm font-medium hover:bg-accent focus-visible:outline-2 focus-visible:outline-ring"
          >
            {text(`Mở trang ${name}`, `Open ${name}`)}
            <ArrowUpRight className="size-4 shrink-0" aria-hidden="true" />
          </a>
        </div>
      )}
    </>
  )
}
