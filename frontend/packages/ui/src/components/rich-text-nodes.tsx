import * as React from "react"
import type { RichTextNode } from "../lib/entity-rich-text"
import { ExampleTable, RichParagraph } from "./rich-text-blocks"

export type RichTextReference = Extract<RichTextNode, { type: "reference" }>

const hexColor = /^#(?:[\da-f]{3}|[\da-f]{4}|[\da-f]{6}|[\da-f]{8})$/i

/** A color written in the text or saved for an entry; anything else must not reach a style. */
export const safeTextColor = (color: unknown) => (typeof color === "string" && hexColor.test(color) ? color : undefined)

/** Draws parsed rich text; the caller decides how a reference looks and what opens it. */
export function RichTextNodes({
  nodes,
  locale,
  color,
  renderReference,
}: {
  nodes: RichTextNode[]
  locale: string
  /** The color the text around these nodes was given on purpose; references keep it. */
  color?: string
  renderReference: (node: RichTextReference, color?: string) => React.ReactNode
}): React.ReactNode {
  const inside = (children: RichTextNode[], childColor = color) => (
    <RichTextNodes nodes={children} locale={locale} color={childColor} renderReference={renderReference} />
  )
  return nodes.map((node, position) => {
    switch (node.type) {
      case "exampleTable":
        return <ExampleTable rows={node.rows} locale={locale} key={position} />
      case "paragraph":
        return (
          <RichParagraph style={node.style} locale={locale} key={position}>
            {inside(node.children)}
          </RichParagraph>
        )
      case "text":
        return <React.Fragment key={position}>{node.text}</React.Fragment>
      case "strong":
        return <strong key={position}>{inside(node.children)}</strong>
      case "emphasis":
        return <em key={position}>{inside(node.children)}</em>
      case "muted":
        return (
          <span key={position} className="text-muted-foreground">
            {inside(node.children)}
          </span>
        )
      case "mark":
        return (
          <mark key={position} data-slot="rich-text-mark">
            {inside(node.children)}
          </mark>
        )
      case "color": {
        const own = safeTextColor(node.color)
        return (
          <span key={position} style={own ? { color: own } : undefined}>
            {inside(node.children, own)}
          </span>
        )
      }
      case "reference":
        return <React.Fragment key={`${node.entity.id}-${position}`}>{renderReference(node, color)}</React.Fragment>
    }
  })
}
