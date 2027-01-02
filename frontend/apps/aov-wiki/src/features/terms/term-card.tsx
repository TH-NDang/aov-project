import { useRef, type CSSProperties, type Ref } from "react"
import { Link } from "react-router"
import { EntityRichText } from "@aov/ui/components/entity-rich-text"
import { termArt } from "@aov/ui/components/gameplay-icons"
import {
  defaultEntityColor,
  type createEntityIndex,
  type EntityReference,
  type referenceTranslation,
} from "@aov/ui/lib/entity-rich-text"
import { TERM_ITEM_FILTERS } from "@aov/ui/lib/hero-stat-terms"
import { readsInParts } from "@aov/ui/lib/term-layout"
import { useWikiContext, useWikiText } from "../../context/wiki-context"
import { FeedbackDialog } from "../../components/feedback-dialog"
import { STAT_LIMITS, statLimitPath } from "../../lib/stat-limits/stat-limits"
import { warehousePath } from "../../lib/wiki-catalog"
import { SECTION_NAMES } from "../../lib/wiki-sections"
import type { ClipReading } from "./term-clip-model"
import { TermClipFigure } from "./term-clip"
import { useClipTurn } from "./use-clip-turn"

/**
 * One term of the glossary: its picture and name, a clip from the game that shows it, and what it means. The page
 * already shows every term, so the name is a heading, not a link to its own card.
 */
export function TermCard({
  entity,
  translation,
  clip,
  row,
  current,
  index,
  fallbackLocale,
  ref,
}: {
  entity: EntityReference
  translation: NonNullable<ReturnType<typeof referenceTranslation>>
  clip?: ClipReading
  /** The card has a whole row of the list to itself. */
  row: boolean
  current: boolean
  index: ReturnType<typeof createEntityIndex>
  fallbackLocale: string
  ref?: Ref<HTMLLIElement>
}) {
  const { locale, href } = useWikiContext()
  const text = useWikiText()
  const frame = useRef<HTMLButtonElement>(null)
  const turn = useClipTurn(frame)
  const color = entity.display?.color ?? defaultEntityColor(entity)
  const Art = termArt(entity)
  const stat = TERM_ITEM_FILTERS[entity.id]
  const limit = STAT_LIMITS.find(({ terms }) => terms.includes(entity.id))
  return (
    <li
      id={`term-${entity.id}`}
      ref={ref}
      data-row={row ? "" : undefined}
      data-parts={row && readsInParts(translation.description) ? "" : undefined}
    >
      <article
        className="wiki-term"
        aria-current={current ? "true" : undefined}
        data-clip={clip ? "" : undefined}
        style={color ? ({ "--term-color": color } as CSSProperties) : undefined}
        {...(clip ? turn.card : undefined)}
      >
        <Art size={40} className="wiki-term-art" />
        <div className="wiki-term-head">
          <h2>{translation.name}</h2>
          <span className="wiki-term-edit">
            <FeedbackDialog
              target={[text(...SECTION_NAMES.terms), translation.name]}
              identity={`terms/${entity.id}`}
              fields={[
                { label: text("Giải thích", "Explanation"), value: translation.description, multiline: true },
                { label: text("Tên thuật ngữ", "Term name"), value: translation.name },
                { label: text("Tên gọi khác", "Other names"), value: translation.aliases.join(", ") },
              ]}
            />
          </span>
          {translation.aliases.length > 0 && (
            <p className="wiki-term-aliases">
              {text("Còn gọi là", "Also called")} {translation.aliases.join(", ")}
            </p>
          )}
        </div>
        {clip && (
          <TermClipFigure clip={clip} name={translation.name} color={color} playing={turn.playing} frame={frame} />
        )}
        <div className="wiki-term-body">
          {translation.description ? (
            <EntityRichText
              text={translation.description}
              index={index}
              locale={locale}
              fallbackLocale={fallbackLocale}
              autoRecognize={false}
              context="wiki"
            />
          ) : (
            text("Chưa có giải thích cho thuật ngữ này.", "This term has no explanation yet.")
          )}
          {/* The shop changes each patch, so a stat's items are read from the item catalog itself. */}
          {stat && (
            <Link
              className="wiki-term-items"
              to={href(`${warehousePath("items")}?${new URLSearchParams({ stats: stat })}`)}
            >
              {text("Mọi trang bị có chỉ số này", "Every item with this stat")}
            </Link>
          )}
          {limit && (
            <Link className="wiki-term-items" to={href(statLimitPath(limit.id))}>
              {text("Giới hạn và cách cộng", "Its limit and how it adds up")}
            </Link>
          )}
        </div>
      </article>
    </li>
  )
}
