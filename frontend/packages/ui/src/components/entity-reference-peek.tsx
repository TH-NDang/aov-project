import { useState, type ReactElement } from "react"
import { createEntityIndex, entityKindLabel, parseRichText, type EntityReference } from "../lib/entity-rich-text"
import { splitStatLines } from "../lib/item-stat-lines"
import { entryText, ReferenceStats } from "./entity-reference-card"
import { EntityReferenceArtwork, type EntityIconResolver } from "./entity-reference-icon"
import { HoverCard, HoverCardContent, HoverCardTrigger } from "./hover-card"
import { RichTextNodes } from "./rich-text-nodes"

const nothingKnown = createEntityIndex([], "vi-VN", "vi-VN")

/**
 * What an entry is, beside something that does another thing when pressed, such as a slot that changes its item. It
 * opens under a mouse or the keyboard only and holds nothing to press; where a press is free, `EntityReferencePopover`
 * shows the whole card.
 */
export function EntityReferencePeek({
  entity,
  locale,
  fallbackLocale = "vi-VN",
  resolveIcon,
  disabled = false,
  children,
}: {
  entity: EntityReference
  locale: string
  fallbackLocale?: string
  resolveIcon?: EntityIconResolver
  /** Kept shut, such as while what the press opened is on the screen. */
  disabled?: boolean
  /** Must accept a ref and DOM handlers. */
  children: ReactElement
}) {
  const [open, setOpen] = useState(false)
  const { name, description } = entryText({ entity }, locale, fallbackLocale)
  const { stats, effects } = splitStatLines(description ?? "")
  return (
    <HoverCard openDelay={150} closeDelay={80} open={open && !disabled} onOpenChange={setOpen}>
      <HoverCardTrigger
        asChild
        // The focus that comes back once a choice is made is not a question about what was chosen.
        onFocus={(event) => !event.currentTarget.matches(":focus-visible") && event.preventDefault()}
      >
        {children}
      </HoverCardTrigger>
      <HoverCardContent align="start" sideOffset={8} collisionPadding={12} className="w-80 space-y-2 rounded-xl">
        <div className="flex items-start gap-3">
          <EntityReferenceArtwork entity={entity} resolveIcon={resolveIcon} className="size-11 rounded-lg" />
          <div className="min-w-0 flex-1">
            <p className="text-xs font-medium text-muted-foreground">{entityKindLabel(entity.kind, locale)}</p>
            <p className="font-semibold leading-snug">{name}</p>
          </div>
        </div>
        {stats.length > 0 && <ReferenceStats stats={stats} />}
        {effects.map((effect, at) => (
          <p key={at} className="text-sm leading-6 whitespace-pre-wrap text-muted-foreground">
            <RichTextNodes
              nodes={parseRichText(effect, nothingKnown, { autoRecognize: false })}
              locale={locale}
              renderReference={(node) => node.label}
            />
          </p>
        ))}
      </HoverCardContent>
    </HoverCard>
  )
}
