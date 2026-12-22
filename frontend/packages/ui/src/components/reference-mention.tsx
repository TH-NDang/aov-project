import * as React from "react"
import { defaultEntityColor, entityKindLabel } from "../lib/entity-rich-text"
import { skillReferenceContext } from "../lib/skill-reference-context"
import { cn } from "../lib/utils"
import { EntityReferenceArtwork, type EntityIconResolver } from "./entity-reference-icon"
import { safeTextColor, type RichTextReference } from "./rich-text-nodes"

/**
 * An entry named inside a sentence, with its picture before the name. It is plain inline text, not a button: it wraps
 * with its sentence and a reader can select across it. What a click does is up to the caller.
 */
export function ReferenceMention({
  node,
  locale,
  color,
  icons = true,
  resolveIcon,
  onKeyDown,
  ...props
}: {
  node: RichTextReference
  locale: string
  /** The color the text around the name was given on purpose. */
  color?: string
  icons?: boolean
  resolveIcon?: EntityIconResolver
} & Omit<React.ComponentProps<"span">, "color" | "children" | "className" | "style">) {
  const { entity } = node
  const skill = skillReferenceContext(entity, locale, node.actualLocale)
  const kind = entityKindLabel(entity.kind, locale)
  return (
    <span
      role="button"
      tabIndex={0}
      aria-label={`${kind}: ${skill && node.manual ? `${skill.ownerName} · ` : ""}${node.label}${skill?.detail ? ` · ${skill.detail}` : ""}`}
      className={cn(
        "cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
        // Square corners: a rounded one bends the ends of the line up.
        entity.display?.underline === true
          ? "border-b border-dotted border-current hover:border-solid focus-visible:border-solid"
          : "rounded-sm hover:underline focus-visible:underline",
      )}
      style={{
        fontWeight: "inherit",
        fontStyle: "inherit",
        textAlign: "inherit",
        color: safeTextColor(color ?? entity.display?.color) ?? defaultEntityColor(entity) ?? "var(--primary)",
      }}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault()
          event.currentTarget.click()
        }
        onKeyDown?.(event)
      }}
      {...props}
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
  )
}
