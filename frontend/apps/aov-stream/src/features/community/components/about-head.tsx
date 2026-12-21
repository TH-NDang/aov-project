import { resolveEntityRoute } from "@aov/ui/lib/entity-rich-text"
import { GoLink } from "../../../components/go-link"
import { StreamIcon } from "../../../components/stream-icon"
import { useStreamLocale } from "../../../components/stream-locale"
import { useSubjectReferences } from "../../../lib/use-references"
import { SubjectChip, subjectName } from "./subject-chip"
import { Tip } from "../../../components/stream-tip"
import "./about-head.css"

/**
 * The head of the feed narrowed to one subject: what others wrote about it, the subject itself, which opens its own page
 * where its own posts are, and the button back to the whole feed. Until the subject's name is read it says only that the
 * feed is narrowed.
 */
export function AboutHead({ about, onClear }: { about: string; onClear: () => void }) {
  const { text, languageTag } = useStreamLocale()
  const [entity] = useSubjectReferences([about])
  const to = entity && resolveEntityRoute(entity, "stream")
  const chip = entity && <SubjectChip entity={entity} logos large />
  const name = entity && subjectName(entity, languageTag)
  return (
    <div className="ps-about-head">
      <span className="ps-about-head-words">
        {entity
          ? text("Mọi người nói về", "What people say about")
          : text("Bài viết về một mục", "Posts about one subject")}
      </span>
      {chip &&
        (to ? (
          <GoLink to={to} plain className="ps-about-link">
            {chip}
          </GoLink>
        ) : (
          chip
        ))}
      <Tip label={text("Xem mọi bài viết", "See every post")}>
        <button
          type="button"
          className="hub-icon-button ps-about-clear"
          aria-label={
            name
              ? text(`Xem mọi bài viết, không chỉ về ${name}`, `See every post, not only those about ${name}`)
              : text("Xem mọi bài viết", "See every post")
          }
          onClick={onClear}
        >
          <StreamIcon name="close" size={18} />
        </button>
      </Tip>
    </div>
  )
}
