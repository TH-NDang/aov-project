import type { PostSubjectKind } from "@aov/community-contracts"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { resolveEntityRoute, type EntityReference } from "@aov/ui/lib/entity-rich-text"
import { EntityFollowButton } from "../../../components/entity-follow"
import { GoLink } from "../../../components/go-link"
import { StreamIcon } from "../../../components/stream-icon"
import { useStreamLocale } from "../../../components/stream-locale"
import { Tip } from "../../../components/stream-tip"
import { useSubjectReferences } from "../../../lib/use-references"
import { followKindOf, isPageSubject } from "../model/subject-follow"
import { PageFollowButton } from "./page-follow"
import { SubjectMark, subjectName } from "./subject-chip"
import "./about-head.css"

/**
 * The head of the feed narrowed to one subject: its picture, its name, which opens its own page, and Follow, which
 * brings what is said about it higher in the reader's feed. A computer also has the button back to the whole feed; a
 * phone has the bar's way back. Until the subject's name is read it says only that the feed is narrowed.
 */
export function AboutHead({ about, onClear }: { about: string; onClear: () => void }) {
  const { text, languageTag } = useStreamLocale()
  const compact = usePageLayout() === "compact"
  const [entity] = useSubjectReferences([about])
  const to = entity && resolveEntityRoute(entity, "stream")
  const name = entity ? subjectName(entity, languageTag) : text("Một chủ đề", "One subject")
  return (
    <header className="ps-about-head">
      {entity ? <SubjectMark entity={entity} logos size={56} /> : <span className="hub-skeleton ps-about-head-ghost" />}
      <div className="ps-about-head-words">
        <h1>
          {to ? (
            <GoLink to={to} plain>
              {name}
            </GoLink>
          ) : (
            name
          )}
        </h1>
        <p>{text("Bài viết và video", "Posts and videos")}</p>
      </div>
      {entity && <SubjectFollow entity={entity} name={name} />}
      {!compact && (
        <Tip label={text("Xem cả bảng tin", "See the whole feed")}>
          <button
            type="button"
            className="hub-icon-button"
            aria-label={text(`Xem cả bảng tin, không chỉ về ${name}`, `See the whole feed, not only ${name}`)}
            onClick={onClear}
          >
            <StreamIcon name="close" size={18} />
          </button>
        </Tip>
      )}
    </header>
  )
}

/** Follow for a subject: its page's, or its own where it has none; a game entry other than a hero has neither. */
function SubjectFollow({ entity, name }: { entity: EntityReference; name: string }) {
  const kind = entity.kind as PostSubjectKind
  if (isPageSubject(kind)) return <PageFollowButton id={entity.id} name={name} worded />
  const follows = followKindOf(kind)
  return follows ? <EntityFollowButton kind={follows} id={entity.id} name={name} worded /> : null
}
