import { useId, type CSSProperties, type ReactNode } from "react"
import { Pencil } from "lucide-react"
import { Button } from "@aov/ui/components/button"
import { EntityRichText } from "@aov/ui/components/entity-rich-text"
import type { EntityIconResolver } from "@aov/ui/components/entity-reference-icon"
import { termArt } from "@aov/ui/components/gameplay-icons"
import {
  defaultEntityColor,
  referenceTranslation,
  type EntityIndex,
  type EntityReference,
} from "@aov/ui/lib/entity-rich-text"
import { lastRowShare, readsInParts, readsWide } from "@aov/ui/lib/term-layout"
import { cn } from "@aov/ui/lib/utils"
import { catalogLanguageWord } from "./catalog-languages"

const HEX = /^#(?:[\da-f]{3}|[\da-f]{6}|[\da-f]{8})$/i

type TermText = NonNullable<ReturnType<typeof referenceTranslation>>

type CardsContext = {
  locale: string
  fallbackLocale: string
  index: EntityIndex
  resolveIcon?: EntityIconResolver
  selected: string
  onSelect: (key: string) => void
}

/**
 * The terms as the Wiki shows them. The glossary comes first, every term a card with its picture in its colour, its
 * name, the other names it goes by and its whole explanation: short explanations three to a row on a wide page, a long
 * one a row of its own. The terms kept only for translation follow in smaller cards, since the Wiki never shows them.
 * Each card opens the same editor as the table.
 */
export function TermCards({ terms, ...context }: { terms: readonly EntityReference[] } & CardsContext) {
  const { locale, fallbackLocale } = context
  const cards = terms.flatMap((entity) => {
    const text = referenceTranslation(entity, locale, fallbackLocale)
    return text ? [{ entity, text }] : []
  })
  const byName = (a: { text: TermText }, b: { text: TermText }) => a.text.name.localeCompare(b.text.name, locale)
  const glossary = cards
    .filter(({ entity }) => entity.inGlossary !== false)
    .map((card) => ({ ...card, wide: readsWide(card.text.description) }))
    .sort((a, b) => Number(a.wide) - Number(b.wide) || byName(a, b))
  const translationOnly = cards.filter(({ entity }) => entity.inGlossary === false).sort(byName)
  // When every such term is picked by @, the group says so once instead of on every card.
  const allPicked = translationOnly.every(({ entity }) => entity.autoMatch === false)
  const short = glossary.filter(({ wide }) => !wide).length
  return (
    <div className="grid gap-6">
      {glossary.length > 0 && (
        <TermGroup title="Trên Wiki" count={glossary.length}>
          <ul
            aria-label="Thuật ngữ trên Wiki"
            className="grid grid-cols-1 gap-2.5 @min-[720px]/catalog:grid-cols-2 @min-[1000px]/catalog:grid-cols-6"
          >
            {glossary.map(({ entity, text, wide }, position) => {
              const share = wide ? undefined : lastRowShare(short, short - position)
              return (
                <li
                  key={entity.id}
                  className={cn(
                    "min-w-0",
                    wide
                      ? "col-span-full"
                      : cn(
                          share?.two === "full" && "@min-[720px]/catalog:col-span-full",
                          share?.three === "full"
                            ? "@min-[1000px]/catalog:col-span-full"
                            : share?.three === "half"
                              ? "@min-[1000px]/catalog:col-span-3"
                              : "@min-[1000px]/catalog:col-span-2",
                        ),
                  )}
                >
                  <TermCard entity={entity} text={text} wide={wide} markPicked {...context} />
                </li>
              )
            })}
          </ul>
        </TermGroup>
      )}
      {translationOnly.length > 0 && (
        <TermGroup
          title="Chỉ dùng khi dịch"
          count={translationOnly.length}
          note={`Không hiện trên Wiki, chỉ giúp dịch đúng tên.${allPicked ? " Gắn vào mô tả bằng @." : ""}`}
        >
          <ul
            aria-label="Thuật ngữ chỉ dùng khi dịch"
            className="grid grid-cols-1 gap-2 @min-[720px]/catalog:grid-cols-2 @min-[1000px]/catalog:grid-cols-3"
          >
            {translationOnly.map(({ entity, text }) => (
              <li key={entity.id} className="min-w-0">
                <TermCard entity={entity} text={text} compact markPicked={!allPicked} {...context} />
              </li>
            ))}
          </ul>
        </TermGroup>
      )}
    </div>
  )
}

function TermGroup({
  title,
  count,
  note,
  children,
}: {
  title: string
  count: number
  note?: string
  children: ReactNode
}) {
  const titleId = useId()
  return (
    <section aria-labelledby={titleId} className="grid gap-2.5">
      <header className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
        <h3 id={titleId} className="type-section-title">
          {title}
        </h3>
        <span className="type-meta tabular-nums">{count}</span>
        {note && <p className="basis-full type-meta">{note}</p>}
      </header>
      {children}
    </section>
  )
}

function TermCard({
  entity,
  text,
  wide = false,
  compact = false,
  markPicked,
  locale,
  fallbackLocale,
  index,
  resolveIcon,
  selected,
  onSelect,
}: {
  entity: EntityReference
  text: TermText
  wide?: boolean
  compact?: boolean
  /** Whether to mark a term that is linked only when picked by @. */
  markPicked: boolean
} & CardsContext) {
  const nameId = useId()
  const key = `term:${entity.id}`
  const Art = termArt(entity)
  const color = HEX.test(entity.display?.color ?? "") ? entity.display!.color : defaultEntityColor(entity)
  const translated = text.locale.toLowerCase() === locale.toLowerCase()
  const parts = wide && readsInParts(text.description)
  const marks = [
    ...(text.aliases.length ? [<span key="aliases">Còn gọi là {text.aliases.join(", ")}</span>] : []),
    ...(!translated ? [<Mark key="language">Chưa có bản {catalogLanguageWord(locale)}</Mark>] : []),
    ...(markPicked && entity.autoMatch === false ? [<Mark key="manual">Chọn bằng @</Mark>] : []),
  ]
  return (
    <article
      aria-labelledby={nameId}
      aria-current={selected === key || undefined}
      style={color ? ({ "--term-color": color } as CSSProperties) : undefined}
      className={cn(
        "grid h-full content-start rounded-xl border bg-card",
        compact
          ? "grid-cols-[28px_minmax(0,1fr)] gap-x-2.5 gap-y-1 px-3 py-2.5"
          : "grid-cols-[40px_minmax(0,1fr)] gap-x-3 gap-y-1.5 px-4 py-3.5",
        selected === key && "border-primary/50 bg-primary/5",
      )}
    >
      <Art
        size={compact ? 28 : 40}
        aria-hidden
        className={cn(
          "text-(--term-color,var(--muted-foreground))",
          wide ? "@min-[720px]/catalog:row-span-2" : "row-span-2",
        )}
      />
      <div
        className={cn(
          "col-start-2 grid grid-cols-[minmax(0,1fr)_auto] content-center gap-x-2",
          compact ? "min-h-7" : "min-h-10",
        )}
      >
        <h4
          id={nameId}
          className={cn(
            "font-semibold break-words text-(--term-color,var(--foreground))",
            compact ? "text-sm leading-5" : "text-base leading-6",
          )}
        >
          {text.name}
        </h4>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className={cn("-mr-2 size-8", compact ? "-my-1" : "-my-1.5")}
          aria-label={`Sửa ${text.name}`}
          title="Sửa"
          onClick={() => onSelect(key)}
        >
          <Pencil aria-hidden />
        </Button>
        {marks.length > 0 && (
          <p className="col-span-2 flex flex-wrap items-center gap-x-1.5 gap-y-1 type-meta">{marks}</p>
        )}
      </div>
      <div
        className={cn(
          "type-body min-w-0 text-foreground/80",
          wide ? "col-span-2 @min-[720px]/catalog:col-span-1 @min-[720px]/catalog:col-start-2" : "col-start-2",
          parts &&
            "@min-[720px]/catalog:[&_[data-slot=entity-rich-text]]:grid @min-[720px]/catalog:[&_[data-slot=entity-rich-text]]:grid-cols-[repeat(auto-fit,minmax(320px,1fr))] @min-[720px]/catalog:[&_[data-slot=entity-rich-text]]:items-start @min-[720px]/catalog:[&_[data-slot=entity-rich-text]]:gap-x-7 @min-[720px]/catalog:[&_[data-slot=entity-rich-text]]:gap-y-1",
        )}
      >
        {text.description ? (
          <EntityRichText
            text={text.description}
            index={index}
            locale={locale}
            fallbackLocale={fallbackLocale}
            autoRecognize={false}
            context="admin"
            resolveIcon={resolveIcon}
          />
        ) : (
          <span className="text-muted-foreground">Chưa có giải thích cho thuật ngữ này.</span>
        )}
      </div>
    </article>
  )
}

/** An editor's note beside the other names: what the Wiki reader does not see. */
function Mark({ children }: { children: ReactNode }) {
  return <span className="inline-flex rounded bg-muted px-1.5 py-0.5 text-xs text-muted-foreground">{children}</span>
}
