import * as React from "react"
import {
  createEntityIndex,
  entityKindLabel,
  parseRichText,
  defaultEntityColor,
  type EntityReference,
  type RichTextNode,
  type ReferenceScope,
} from "../lib/entity-rich-text"
import { countryReferences } from "../lib/country-references"
import { skillReferenceContext } from "../lib/skill-reference-context"
import { EntityReferenceArtwork, type EntityIconResolver } from "./entity-reference-icon"
import { EntityReferencePopover } from "./entity-reference-popover"
import { ExampleTable, RichParagraph } from "./rich-text-blocks"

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
