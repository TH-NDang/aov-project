import * as React from "react"
import { ArrowUpRight, X } from "lucide-react"
import { entityKindIcons } from "./entity-kind-icons"
import {
  createEntityIndex,
  entityKindLabel,
  parseRichText,
  resolveEntityRoute,
  safeLinkUrl,
  safeEntityIconUrl,
  referenceTranslation,
  validSkillReference,
  defaultEntityColor,
  type EntityReference,
  type RichTextNode,
  type ReferenceScope,
} from "../lib/entity-rich-text"
import { Slot } from "radix-ui"
import { termIcon } from "./gameplay-icons"
import { Popover, PopoverContent, PopoverTrigger } from "./popover"
import { ExampleTable, RichParagraph } from "./rich-text-blocks"
import { observeReferenceIcon } from "../lib/observe-reference-icon"
import { countryReferenceFlag, countryReferences } from "../lib/country-references"

export interface EntityRichTextProps {
  text: string
  entities?: EntityReference[]
  index?: ReturnType<typeof createEntityIndex>
  locale: string
  fallbackLocale?: string
  autoRecognize?: boolean
  firstOccurrenceOnly?: boolean
  /** Shows the `<mark>` tags the page added to the text, such as the words one variant of a skill changes. */
  marks?: boolean
  referenceScope?: ReferenceScope
  icons?: boolean
  resolveIcon?: EntityIconResolver
  context: "admin" | "wiki"
  className?: string
}

const emptyEntities: EntityReference[] = []
const hexColor = /^#(?:[\da-f]{3}|[\da-f]{4}|[\da-f]{6}|[\da-f]{8})$/i

/** A picture that fills its square, or a logo shown whole, on the plate it was drawn for when the theme is not it. */
export type EntityIcon = string | { url: string; plate?: "light" | "dark" }

export type EntityIconResolver = ((entity: EntityReference) => Promise<EntityIcon | null | undefined>) & {
  subscribe?: (entity: EntityReference, update: (icon: EntityIcon | null | undefined) => void) => () => void
}

type ReferenceIconProps = {
  entity: EntityReference
  resolveIcon?: EntityIconResolver
  className?: string
  defer?: boolean
}

let sizeIcon: (url: string) => string = (url) => url

/**
 * Lets an app fetch reference icons through its image service at the size they are drawn, instead of the stored
 * picture. An icon whose resized copy fails falls back to the stored one.
 */
export function sizeReferenceIcons(sizer: (url: string) => string) {
  sizeIcon = sizer
}

export function EntityReferenceIcon(props: ReferenceIconProps) {
  return props.defer ? <DeferredReferenceIcon {...props} /> : <ResolvedReferenceIcon {...props} />
}

function DeferredReferenceIcon(props: ReferenceIconProps) {
  const element = React.useRef<HTMLSpanElement>(null)
  const [visible, setVisible] = React.useState(false)
  React.useEffect(() => {
    if (visible || !element.current) return
    return observeReferenceIcon(element.current, () => setVisible(true))
  }, [visible])
  return (
    <span ref={element} aria-hidden="true" className={`inline-flex shrink-0 ${props.className ?? "size-4"}`}>
      <ResolvedReferenceIcon {...props} resolveIcon={visible ? props.resolveIcon : undefined} className="size-full" />
    </span>
  )
}

function ResolvedReferenceIcon({ entity, resolveIcon, className = "size-4" }: ReferenceIconProps) {
  const [resolved, setResolved] = React.useState<EntityIcon | null | undefined>(undefined)
  const [failed, setFailed] = React.useState<readonly string[]>([])
  // The entity object can be rebuilt on every render; its id, kind and icon decide when the icon is looked up again.
  const currentEntity = React.useEffectEvent(() => entity)
  React.useEffect(() => {
    setResolved(undefined)
    const target = currentEntity()
    if (!resolveIcon || !target.iconAssetId) return
    if (resolveIcon.subscribe) return resolveIcon.subscribe(target, setResolved)
    let active = true
    void resolveIcon(target).then(
      (value) => {
        if (active) setResolved(value)
      },
      () => {},
    )
    return () => {
      active = false
    }
  }, [entity.id, entity.kind, entity.iconAssetId, resolveIcon])
  const own = safeEntityIconUrl(entity.icon)
  const logo = !own && typeof resolved === "object" ? resolved : undefined
  const stored = own ?? safeEntityIconUrl(logo ? logo.url : resolved)
  const icon = stored && [sizeIcon(stored), stored].find((url) => !failed.includes(url))
  const Fallback = entityKindIcons[entity.kind]
  if (entity.kind === "country") {
    const flag = countryReferenceFlag(entity.id)
    if (flag)
      return (
        <img
          src={flag}
          alt=""
          aria-hidden="true"
          className={`inline shrink-0 rounded-sm object-contain align-text-bottom ${className}`}
        />
      )
    if (entity.id !== "GLOBAL")
      return (
        <span
          aria-hidden="true"
          className={`inline-flex shrink-0 items-center justify-center rounded-sm bg-muted text-xs leading-none font-semibold text-muted-foreground ${className}`}
        >
          {entity.id}
        </span>
      )
  }
  return icon ? (
    <img
      src={icon}
      alt=""
      aria-hidden="true"
      loading="lazy"
      decoding="async"
      data-logo-plate={logo?.plate}
      className={`inline shrink-0 rounded-sm align-text-bottom ${logo ? "object-contain" : "bg-muted object-cover"} ${className}`}
      onError={() => setFailed((current) => [...current, icon])}
    />
  ) : (
    <span
      aria-hidden="true"
      className={`inline-flex shrink-0 items-center justify-center rounded-sm bg-muted text-muted-foreground align-text-bottom ${className}`}
      data-slot="entity-icon-placeholder"
    >
      <Fallback className="size-[70%]" />
    </span>
  )
}

export function EntityReferenceArtwork(props: ReferenceIconProps) {
  const TermArt = props.entity.kind === "term" ? termIcon(props.entity) : undefined
  if (TermArt)
    return <TermArt aria-hidden="true" className={`inline shrink-0 align-text-bottom ${props.className ?? "size-5"}`} />
  if (props.entity.kind !== "skill" || !validSkillReference(props.entity)) return <EntityReferenceIcon {...props} />
  return (
    <span
      aria-hidden="true"
      className={`relative inline-flex shrink-0 align-text-bottom ${props.className ?? "size-5"}`}
    >
      <EntityReferenceIcon {...props} className="size-full overflow-hidden rounded-full" />
      <EntityReferenceIcon
        entity={props.entity.owner!}
        resolveIcon={props.resolveIcon}
        defer={props.defer}
        className="absolute -bottom-[12%] -right-[15%] size-[55%] overflow-hidden rounded-full border-2 border-background bg-background"
      />
    </span>
  )
}

export function skillReferenceContext(entity: EntityReference, locale: string, fallbackLocale = "vi-VN") {
  if (entity.kind !== "skill" || !validSkillReference(entity)) return undefined
  const english = locale.startsWith("en")
  const owner = referenceTranslation(entity.owner!, locale, fallbackLocale)
  const slot =
    Number.isInteger(entity.sourceSlot) && entity.sourceSlot! >= 0
      ? entity.sourceSlot === 0
        ? english
          ? "Passive"
          : "Nội tại"
        : english
          ? `Ability ${entity.sourceSlot}`
          : `Chiêu ${entity.sourceSlot}`
      : undefined
  const variant =
    Number.isInteger(entity.variantNo) && entity.variantNo! > 0
      ? english
        ? `Form ${entity.variantNo}`
        : `Biến thể ${entity.variantNo}`
      : undefined
  return {
    ownerName: owner?.name ?? entity.heroId!,
    ownerLocale: owner?.locale,
    detail: [slot, typeof entity.formKey === "string" && entity.formKey ? entity.formKey : variant]
      .filter(Boolean)
      .join(", "),
  }
}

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

function EntityMention({
  node,
  locale,
  context,
  explicitColor,
  index,
  icons,
  resolveIcon,
}: {
  node: Extract<RichTextNode, { type: "reference" }>
  locale: string
  context: "admin" | "wiki"
  explicitColor?: string
  index: ReturnType<typeof createEntityIndex>
  icons: boolean
  resolveIcon?: EntityIconResolver
}) {
  const entity = node.entity
  const skill = skillReferenceContext(entity, locale, node.actualLocale)
  const kind = entityKindLabel(entity.kind, locale)
  const color = explicitColor ?? entity.display?.color
  const validColor = typeof color === "string" && hexColor.test(color) ? color : defaultEntityColor(entity)
  const style: React.CSSProperties = {
    fontWeight: "inherit",
    fontStyle: "inherit",
    textAlign: "inherit",
    color: validColor ?? "var(--primary)",
    ...(entity.display?.underline === true ? { borderBottom: "1px dotted currentColor" } : {}),
  }
  return (
    <EntityReferencePopover
      entity={entity}
      locale={locale}
      actualLocale={node.actualLocale}
      context={context}
      index={index}
      resolveIcon={resolveIcon}
      label={node.label}
    >
      {/* Plain inline text, not a button: it wraps with its sentence and a reader can select across it. */}
      <span
        role="button"
        tabIndex={0}
        aria-label={`${kind}: ${skill && node.manual ? `${skill.ownerName} · ` : ""}${node.label}${skill?.detail ? ` · ${skill.detail}` : ""}`}
        className="cursor-pointer rounded-sm hover:underline focus-visible:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        style={style}
        onKeyDown={(event) => {
          if (event.key !== "Enter" && event.key !== " ") return
          event.preventDefault()
          event.currentTarget.click()
        }}
      >
        {icons && entity.display?.showIcon !== false && entity.kind !== "term" && (
          <EntityReferenceArtwork
            entity={entity}
            resolveIcon={resolveIcon}
            className={skill ? "mr-1.5 size-[1.25em]" : "mr-1 size-[1.1em]"}
          />
        )}
        {skill && node.manual && (
          <>
            <span className="opacity-75">{skill.ownerName}</span>
            <span aria-hidden="true" className="mx-1 opacity-50">
              ›
            </span>
          </>
        )}
        {node.label}
      </span>
    </EntityReferencePopover>
  )
}

export function EntityRichText({
  text,
  entities = emptyEntities,
  index,
  locale,
  fallbackLocale = "vi-VN",
  autoRecognize = true,
  firstOccurrenceOnly = true,
  marks = false,
  referenceScope = "game",
  icons = true,
  resolveIcon,
  context,
  className,
}: EntityRichTextProps) {
  const resolvedIndex = React.useMemo(() => {
    const base = index ?? createEntityIndex(entities, locale, fallbackLocale, { scope: referenceScope })
    const countries = createEntityIndex(countryReferences, locale, fallbackLocale)
    return { ...base, byId: new Map([...countries.byId, ...base.byId]) }
  }, [index, entities, locale, fallbackLocale, referenceScope])
  const nodes = React.useMemo(
    () => parseRichText(text, resolvedIndex, { autoRecognize, firstOccurrenceOnly, marks }),
    [text, resolvedIndex, autoRecognize, firstOccurrenceOnly, marks],
  )
  const renderNodes = (items: RichTextNode[], explicitColor?: string): React.ReactNode =>
    items.map((node, position) => {
      if (node.type === "exampleTable") return <ExampleTable rows={node.rows} locale={locale} key={position} />
      if (node.type === "paragraph")
        return (
          <RichParagraph style={node.style} locale={locale} key={position}>
            {renderNodes(node.children, explicitColor)}
          </RichParagraph>
        )
      if (node.type === "text") return <React.Fragment key={position}>{node.text}</React.Fragment>
      if (node.type === "strong") return <strong key={position}>{renderNodes(node.children, explicitColor)}</strong>
      if (node.type === "emphasis") return <em key={position}>{renderNodes(node.children, explicitColor)}</em>
      if (node.type === "muted")
        return (
          <span key={position} className="text-muted-foreground">
            {renderNodes(node.children, explicitColor)}
          </span>
        )
      if (node.type === "mark")
        return (
          <mark key={position} data-slot="rich-text-mark">
            {renderNodes(node.children, explicitColor)}
          </mark>
        )
      if (node.type === "color")
        return (
          <span key={position} style={hexColor.test(node.color) ? { color: node.color } : undefined}>
            {renderNodes(node.children, hexColor.test(node.color) ? node.color : explicitColor)}
          </span>
        )
      return (
        <EntityMention
          key={`${node.entity.id}-${position}`}
          node={node}
          locale={locale}
          context={context}
          explicitColor={explicitColor}
          index={resolvedIndex}
          icons={icons}
          resolveIcon={resolveIcon}
        />
      )
    })
  return (
    <span className={className} data-slot="entity-rich-text">
      {renderNodes(nodes)}
    </span>
  )
}
