import * as React from "react"
import { createEntityIndex, parseRichText, type EntityReference, type ReferenceScope } from "../lib/entity-rich-text"
import { countryReferences } from "../lib/country-references"
import type { EntityIconResolver } from "./entity-reference-icon"
import { EntityReferencePopover } from "./entity-reference-popover"
import { ReferenceMention } from "./reference-mention"
import { RichTextNodes } from "./rich-text-nodes"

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
  return (
    <span className={className} data-slot="entity-rich-text">
      <RichTextNodes
        nodes={nodes}
        locale={locale}
        renderReference={(node, color) => (
          <EntityReferencePopover
            entity={node.entity}
            locale={locale}
            actualLocale={node.actualLocale}
            context={context}
            index={resolvedIndex}
            resolveIcon={resolveIcon}
            label={node.label}
          >
            <ReferenceMention node={node} locale={locale} color={color} icons={icons} resolveIcon={resolveIcon} />
          </EntityReferencePopover>
        )}
      />
    </span>
  )
}
