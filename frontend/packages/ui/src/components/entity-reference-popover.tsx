import * as React from "react"
import { ArrowUpRight, X } from "lucide-react"
import {
  createEntityIndex,
  entityKindLabel,
  parseRichText,
  referenceTranslation,
  resolveEntityRoute,
  safeLinkUrl,
  type EntityReference,
  type RichTextNode,
} from "../lib/entity-rich-text"
import { skillReferenceContext } from "../lib/skill-reference-context"
import { Slot } from "radix-ui"
import { EntityReferenceArtwork, type EntityIconResolver } from "./entity-reference-icon"
import { Popover, PopoverContent, PopoverTrigger } from "./popover"
import { ExampleTable, RichParagraph } from "./rich-text-blocks"

const hexColor = /^#(?:[\da-f]{3}|[\da-f]{4}|[\da-f]{6}|[\da-f]{8})$/i

function renderDescriptionNodes(nodes: RichTextNode[], locale: string): React.ReactNode {
  return nodes.map((node, position) => {
    if (node.type === "exampleTable") return <ExampleTable rows={node.rows} locale={locale} key={position} />
    if (node.type === "paragraph")
      return (
        <RichParagraph style={node.style} locale={locale} key={position}>
          {renderDescriptionNodes(node.children, locale)}
        </RichParagraph>
      )
    if (node.type === "text") return <React.Fragment key={position}>{node.text}</React.Fragment>
    if (node.type === "reference") return <React.Fragment key={position}>{node.label}</React.Fragment>
    if (node.type === "strong") return <strong key={position}>{renderDescriptionNodes(node.children, locale)}</strong>
    if (node.type === "emphasis") return <em key={position}>{renderDescriptionNodes(node.children, locale)}</em>
    if (node.type === "muted")
      return (
        <span key={position} className="text-muted-foreground">
          {renderDescriptionNodes(node.children, locale)}
        </span>
      )
    if (node.type === "mark") return <mark key={position}>{renderDescriptionNodes(node.children, locale)}</mark>
    return (
      <span key={position} style={hexColor.test(node.color) ? { color: node.color } : undefined}>
        {renderDescriptionNodes(node.children, locale)}
      </span>
    )
  })
}

export type EntityReferencePopoverProps = {
  entity: EntityReference
  locale: string
  /** Locale the label was matched in; defaults to the best translation for `locale`. */
  actualLocale?: string
  fallbackLocale?: string
  context: "admin" | "wiki"
  /** Used to render references inside the description; an empty index is used when omitted. */
  index?: ReturnType<typeof createEntityIndex>
  resolveIcon?: EntityIconResolver
  /** Name shown when the entity has no translation. */
  label?: string
  /** The element that opens the card on hover, focus or click; must accept a ref and DOM handlers. */
  children: React.ReactElement
}

const emptyIndex = createEntityIndex([], "vi-VN", "vi-VN")

/** Kinds the game draws round (an arcana, an enchantment, a spell), whose picture on the card is cut round to match. */
const ROUND_KINDS = new Set<string>(["arcana", "enchantment", "spell"])

/**
 * The wiki reference card (artwork, kind, name, description and a link to the entry) around any trigger, so other
 * screens show heroes, items or terms exactly like rich-text mentions do.
 */
export function EntityReferencePopover({
  entity,
  locale,
  actualLocale,
  fallbackLocale = "vi-VN",
  context,
  index = emptyIndex,
  resolveIcon,
  label,
  children,
}: EntityReferencePopoverProps) {
  const [open, setOpen] = React.useState(false)
  const trigger = React.useRef<HTMLElement>(null)
  const content = React.useRef<HTMLDivElement>(null)
  const closeTimer = React.useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const titleId = React.useId()
  const descriptionId = React.useId()
  const suppressFocus = React.useRef(false)
  // Pressing may be the start of selecting text, so only a finished click opens the card.
  const pressed = React.useRef(false)
  React.useEffect(() => () => clearTimeout(closeTimer.current), [])
  const cancelClose = () => clearTimeout(closeTimer.current)
  const show = () => {
    cancelClose()
    setOpen(true)
  }
  const scheduleClose = () => {
    cancelClose()
    closeTimer.current = setTimeout(() => {
      const active = trigger.current?.ownerDocument.activeElement
      if (active !== trigger.current && !content.current?.contains(active ?? null)) setOpen(false)
    }, 180)
  }
  // A reference nobody could resolve carries only a placeholder note, written in both languages.
  const matched =
    (entity.unresolved ? undefined : actualLocale) ??
    referenceTranslation(entity, locale, fallbackLocale)?.locale ??
    locale
  const skill = skillReferenceContext(entity, locale, matched)
  const translation = Array.isArray(entity.translations)
    ? entity.translations.find((entry) => entry.locale === matched)
    : undefined
  // The card's own words follow the screen: the Wiki reads in the page language, Admin stays Vietnamese for any content.
  const english = context === "wiki" && locale.startsWith("en")
  const description =
    translation?.description || (english ? "No description for this entry yet." : "Chưa có mô tả cho mục này.")
  const descriptionNodes = React.useMemo(
    () => (open ? parseRichText(description, index, { autoRecognize: false }) : []),
    [open, description, index],
  )
  const name = translation?.name || label || entity.id
  const kind = entityKindLabel(entity.kind, locale)
  const route = safeLinkUrl(resolveEntityRoute(entity, context, locale))
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Slot.Root
          ref={trigger}
          onPointerEnter={(event: React.PointerEvent) => {
            if (event.pointerType !== "touch" && event.buttons === 0) show()
          }}
          onPointerDown={() => {
            pressed.current = true
            cancelClose()
            setOpen(false)
          }}
          onPointerLeave={scheduleClose}
          onFocus={() => {
            if (!suppressFocus.current && !pressed.current) show()
          }}
          onBlur={scheduleClose}
          onClick={(event: React.MouseEvent<HTMLElement>) => {
            event.preventDefault()
            pressed.current = false
            const selection = event.currentTarget.ownerDocument.getSelection()
            if (selection?.isCollapsed !== false) show()
          }}
          onKeyDown={(event: React.KeyboardEvent) => {
            if (event.key === "Escape") {
              cancelClose()
              setOpen(false)
              event.preventDefault()
            }
          }}
        >
          {children}
        </Slot.Root>
      </PopoverTrigger>
      {/* Above other floating cards too, such as an arcana page's, whose stones open this card. */}
      <PopoverContent
        ref={content}
        align="start"
        collisionPadding={12}
        sideOffset={8}
        className="z-[110] flex max-h-(--radix-popover-content-available-height) w-80 max-w-[calc(100vw-1.5rem)] flex-col overflow-y-auto overscroll-contain rounded-xl p-0 break-words shadow-xl"
        aria-labelledby={titleId}
        aria-describedby={descriptionId}
        onOpenAutoFocus={(event) => event.preventDefault()}
        onCloseAutoFocus={(event) => event.preventDefault()}
        onPointerEnter={cancelClose}
        onPointerLeave={scheduleClose}
        onFocusCapture={cancelClose}
        onBlurCapture={scheduleClose}
        onEscapeKeyDown={() => {
          suppressFocus.current = true
          trigger.current?.focus()
          queueMicrotask(() => {
            suppressFocus.current = false
          })
        }}
      >
        <div className="flex shrink-0 items-start gap-3 border-b bg-muted/30 p-4">
          {ROUND_KINDS.has(entity.kind) ? (
            <span className="inline-flex size-11 shrink-0 overflow-hidden rounded-full">
              <EntityReferenceArtwork entity={entity} resolveIcon={resolveIcon} className="size-full" />
            </span>
          ) : (
            <EntityReferenceArtwork entity={entity} resolveIcon={resolveIcon} className="size-11 rounded-lg" />
          )}
          <div className="min-w-0 flex-1">
            <div className="mb-1 text-xs font-medium text-muted-foreground">{skill ? skill.ownerName : kind}</div>
            <div id={titleId} className="font-semibold leading-snug">
              {name}
            </div>
            {skill?.detail && <div className="mt-1 text-xs text-muted-foreground">{skill.detail}</div>}
          </div>
          <button
            type="button"
            aria-label={english ? `Close ${name}` : `Đóng thông tin ${name}`}
            className="-mr-2 -mt-2 flex size-8 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-accent focus-visible:outline-2 focus-visible:outline-ring"
            onClick={() => setOpen(false)}
          >
            <X className="size-4" />
          </button>
        </div>
        <div
          role="region"
          aria-label={english ? `About ${name}` : `Mô tả ${name}`}
          tabIndex={0}
          className="max-h-64 min-h-12 space-y-3 overflow-y-auto overscroll-contain p-4 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
        >
          {skill && entity.iconSource === "LIBRARY" && (
            <div className="text-xs text-muted-foreground">
              {english ? "Reference picture from the ability library" : "Ảnh tham khảo từ thư viện kỹ năng"}
            </div>
          )}
          {matched.toLowerCase() !== locale.toLowerCase() && (
            <div className="text-xs text-muted-foreground">
              {english ? "Shown in" : "Ngôn ngữ dự phòng:"} {matched}
            </div>
          )}
          <p id={descriptionId} className="whitespace-pre-wrap text-sm leading-6 text-muted-foreground">
            {renderDescriptionNodes(descriptionNodes, locale)}
          </p>
        </div>
        {route && (
          <div className="shrink-0 border-t p-3">
            <a
              href={route}
              className="flex min-h-10 items-center justify-between gap-3 rounded-md border px-3 text-sm font-medium hover:bg-accent focus-visible:outline-2 focus-visible:outline-ring"
            >
              {english ? "Open" : "Mở trang"} {name}
              <ArrowUpRight className="size-4 shrink-0" aria-hidden="true" />
            </a>
          </div>
        )}
      </PopoverContent>
    </Popover>
  )
}
