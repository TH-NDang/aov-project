import * as React from "react"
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
import { termIcon } from "./gameplay-icons"
import { ReferencePeek } from "./reference-peek"
import { ExampleTable, RichParagraph } from "./rich-text-blocks"
import { observeReferenceIcon } from "../lib/observe-reference-icon"
import { countryReferenceFlag, countryReferences } from "../lib/country-references"
import "./entity-rich-text.css"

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
  /** The page's own subjects as `kind:id`, such as the hero of a hero page: named in the text, they stay words. */
  about?: readonly string[]
  className?: string
}

const emptyEntities: EntityReference[] = []
const nothing: readonly string[] = []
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
  /** What a click on the trigger does: open the entry's page, or its card (the default). */
  press?: "page" | "card"
  /** The element that opens the card on hover, focus or click; must accept a ref and DOM handlers. */
  children: React.ReactElement
}

const emptyIndex = createEntityIndex([], "vi-VN", "vi-VN")

/** A description with its formatting; its names stay words, since the card is already about one name. */
function ReferenceDescription({
  text,
  index,
  locale,
}: {
  text: string
  index: ReturnType<typeof createEntityIndex>
  locale: string
}) {
  const nodes = React.useMemo(() => parseRichText(text, index, { autoRecognize: false }), [text, index])
  return <>{renderDescriptionNodes(nodes, locale)}</>
}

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
  press,
  children,
}: EntityReferencePopoverProps) {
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
  const written = translation?.description
  const name = translation?.name || label || entity.id
  const missing = english ? "No description for this entry yet." : "Chưa có mô tả cho mục này."
  const notes = [
    skill &&
      entity.iconSource === "LIBRARY" &&
      (english ? "Reference picture from the ability library" : "Ảnh tham khảo từ thư viện kỹ năng"),
    matched.toLowerCase() !== locale.toLowerCase() && `${english ? "Shown in" : "Ngôn ngữ dự phòng:"} ${matched}`,
  ].filter((note): note is string => typeof note === "string")
  return (
    <ReferencePeek
      press={press}
      card={{
        art: <EntityReferenceArtwork entity={entity} resolveIcon={resolveIcon} className="size-full" />,
        over: skill ? skill.ownerName : entityKindLabel(entity.kind, locale),
        name,
        detail: skill?.detail || undefined,
        notes: notes.length ? (
          <>
            {notes.map((note) => (
              <div key={note} className="aov-peek-note">
                {note}
              </div>
            ))}
          </>
        ) : undefined,
        // Admin shows what is still missing; the Wiki keeps a card without words short.
        description: written ? (
          <ReferenceDescription text={written} index={index} locale={locale} />
        ) : context === "admin" ? (
          missing
        ) : undefined,
        href: safeLinkUrl(resolveEntityRoute(entity, context, locale)),
        english,
      }}
    >
      {children}
    </ReferencePeek>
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
  about,
}: {
  node: Extract<RichTextNode, { type: "reference" }>
  locale: string
  context: "admin" | "wiki"
  explicitColor?: string
  index: ReturnType<typeof createEntityIndex>
  icons: boolean
  resolveIcon?: EntityIconResolver
  about: readonly string[]
}) {
  const entity = node.entity
  const skill = skillReferenceContext(entity, locale, node.actualLocale)
  const kind = entityKindLabel(entity.kind, locale)
  // The page's own subject named in its text is a word: its card and its page are the page itself.
  if (about.includes(`${entity.kind}:${entity.id}`)) return <>{node.label}</>
  const color = explicitColor ?? entity.display?.color
  const validColor = typeof color === "string" && hexColor.test(color) ? color : defaultEntityColor(entity)
  const style: React.CSSProperties = {
    fontWeight: "inherit",
    fontStyle: "inherit",
    textAlign: "inherit",
    color: validColor ?? "var(--primary)",
  }
  // On the Wiki a name is a link: a click opens its page, a new tab opens as for any link, a pointer resting on it
  // shows its card. In Admin it is a preview of the text, where a click only shows the card.
  const route = context === "wiki" ? safeLinkUrl(resolveEntityRoute(entity, context, locale)) : undefined
  const words = (
    <>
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
    </>
  )
  const props = {
    "aria-label": `${kind}: ${skill && node.manual ? `${skill.ownerName} · ` : ""}${node.label}${skill?.detail ? ` · ${skill.detail}` : ""}`,
    className: "aov-mention",
    "data-line": entity.display?.underline === true || undefined,
    style,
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
      press={route ? "page" : "card"}
    >
      {/* Plain inline text, not a button: it wraps with its sentence and a reader can select across it. */}
      {route ? (
        <a {...props} href={route}>
          {words}
        </a>
      ) : (
        <span
          {...props}
          role="button"
          tabIndex={0}
          onKeyDown={(event) => {
            if (event.key !== "Enter" && event.key !== " ") return
            event.preventDefault()
            event.currentTarget.click()
          }}
        >
          {words}
        </span>
      )}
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
  about = nothing,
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
          about={about}
        />
      )
    })
  return (
    <span className={className} data-slot="entity-rich-text">
      {renderNodes(nodes)}
    </span>
  )
}
