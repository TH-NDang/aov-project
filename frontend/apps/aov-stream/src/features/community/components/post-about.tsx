import { useRef, useState, type MouseEvent } from "react"
import { Link } from "react-router"
import { postSubjectKey, type PostSubjectKind } from "@aov/community-contracts"
import { HoverCard, HoverCardContent, HoverCardTrigger } from "@aov/ui/components/hover-card"
import { resolveEntityRoute, type EntityReference } from "@aov/ui/lib/entity-rich-text"
import { GoLink } from "../../../components/go-link"
import { ReferenceCard } from "../../../components/reference-card"
import { StreamIcon } from "../../../components/stream-icon"
import { useStreamLocale } from "../../../components/stream-locale"
import { useSubjectReferences } from "../../../lib/use-references"
import { postsAboutPath } from "../../../lib/posts-about"
import { SubjectChip, subjectName } from "./subject-chip"
import "./post-about.css"

/**
 * What a post is about, under its words: an "About" label and a chip for each subject. Pointing at a chip shows the card of what
 * it names with a way to the other posts about it; a finger opens the card with its first tap, as names in a text do.
 * `besides` is the subject the list itself stands on, which every post of it would name again.
 */
export function PostAbout({ subjects, besides }: { subjects: readonly string[] | undefined; besides?: string }) {
  const { text } = useStreamLocale()
  const named = useSubjectReferences(subjects).filter((entity) => `${entity.kind}:${entity.id}` !== besides)
  if (!named.length) return null
  return (
    <div className="ps-about" role="group" aria-label={text("Bài viết này về", "This post is about")}>
      <span className="ps-about-label">{text("Về", "About")}</span>
      {named.map((entity) => (
        <SubjectLink key={`${entity.kind}:${entity.id}`} entity={entity} />
      ))}
    </div>
  )
}

function SubjectLink({ entity }: { entity: EntityReference }) {
  const { text, languageTag } = useStreamLocale()
  const [open, setOpen] = useState(false)
  const pointer = useRef("")
  const shown = useRef(false)
  const to = resolveEntityRoute(entity, "stream")
  const name = subjectName(entity, languageTag)
  const more = postsAboutPath(postSubjectKey({ kind: entity.kind as PostSubjectKind, id: entity.id }))
  const tapped = (event: MouseEvent) => {
    if (pointer.current !== "touch" || shown.current) return
    event.preventDefault()
    setOpen(true)
  }
  return (
    <HoverCard open={open} onOpenChange={setOpen} openDelay={280} closeDelay={120}>
      <HoverCardTrigger asChild>
        <GoLink
          to={to ?? more}
          plain
          className="ps-about-link"
          onPointerDown={(event) => {
            pointer.current = event.pointerType
            shown.current = open
          }}
          onClick={tapped}
        >
          <SubjectChip entity={entity} logos />
        </GoLink>
      </HoverCardTrigger>
      <HoverCardContent align="start" sideOffset={6} collisionPadding={12} className="hub-ref-popup">
        {to && <ReferenceCard entity={entity} label={name} to={to} />}
        <Link className="ps-about-more" to={more}>
          <StreamIcon name="feed" size={16} />
          <span>{text(`Bài viết khác về ${name}`, `More posts about ${name}`)}</span>
          <StreamIcon name="chevronRight" size={16} />
        </Link>
      </HoverCardContent>
    </HoverCard>
  )
}
