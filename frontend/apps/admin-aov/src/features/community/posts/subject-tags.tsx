import { useState } from "react"
import { Plus, Tag, X } from "lucide-react"
import { MAX_POST_SUBJECTS } from "@aov/community-contracts/post-subjects"
import { Button } from "@aov/ui/components/button"
import { EntityReferenceArtwork } from "@aov/ui/components/entity-reference-icon"
import { Popover, PopoverContent, PopoverTrigger } from "@aov/ui/components/popover"
import type { EntityReference } from "@aov/ui/lib/entity-rich-text"
import { SubjectSearch } from "../components/subject-search"
import { subjectName, type PostNames } from "../components/use-post-names"
import { subjectKeyOf } from "../model/post-desk-model"
import "./subject-tags.css"

/** The other names of a post offered at most. */
const OFFERED = 6

/** What a post is about: each can be taken off, others are searched for or taken from the names the post has. */
export function SubjectTags({
  value,
  offered,
  names,
  onChange,
}: {
  value: readonly string[]
  offered: readonly EntityReference[]
  names: PostNames
  /** None for someone who may only read. */
  onChange?: (subjects: string[]) => void
}) {
  const [adding, setAdding] = useState(false)
  const room = value.length < MAX_POST_SUBJECTS
  const add = (key: string) => onChange?.([...value, key])
  const others = room && onChange ? offered.filter((entity) => !value.includes(subjectKeyOf(entity))) : []
  return (
    <div className="grid gap-2">
      <ul className="sbt" aria-label="Bài nói về">
        {value.map((key) => (
          <SubjectTag
            key={key}
            entity={names.of(key)}
            names={names}
            onRemove={onChange && (() => onChange(value.filter((other) => other !== key)))}
          />
        ))}
        {!value.length && !onChange && <li className="type-body sbt-none">Chưa gắn mục nào</li>}
        {onChange && room && (
          <li>
            <Popover open={adding} onOpenChange={setAdding}>
              <PopoverTrigger asChild>
                <Button type="button" size="sm" variant="outline">
                  <Plus aria-hidden /> {value.length ? "Thêm" : "Chọn mục"}
                </Button>
              </PopoverTrigger>
              <PopoverContent align="start" collisionPadding={16} className="w-80 max-w-[calc(100vw-2rem)] p-2">
                <SubjectSearch
                  names={names}
                  taken={value}
                  autoFocus
                  onClose={() => setAdding(false)}
                  onPick={(key) => {
                    add(key)
                    setAdding(false)
                  }}
                />
              </PopoverContent>
            </Popover>
          </li>
        )}
      </ul>
      {others.length > 0 && (
        <ul className="sbt" aria-label="Tên khác có trong bài">
          {others.slice(0, OFFERED).map((entity) => (
            <li key={subjectKeyOf(entity)}>
              <button
                type="button"
                className="sbt-offer type-body"
                aria-label={`Gắn ${subjectName(entity)}`}
                onClick={() => add(subjectKeyOf(entity))}
              >
                <Plus aria-hidden className="size-3.5" />
                {subjectName(entity)}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

/** One of them: its picture and name, and its × when it may come off. */
function SubjectTag({
  entity,
  names,
  onRemove,
}: {
  /** Absent while the names load, or for something taken off the site since. */
  entity: EntityReference | undefined
  names: PostNames
  onRemove?: () => void
}) {
  const name = entity ? subjectName(entity) : names.loading ? "Đang tải…" : "Mục không còn trên trang"
  return (
    <li className="sbt-tag type-body">
      {entity ? (
        <EntityReferenceArtwork entity={entity} resolveIcon={names.resolveIcon} className="size-6 rounded-full" />
      ) : (
        <Tag aria-hidden className="ml-1.5 size-3.5" />
      )}
      <span className="truncate">{name}</span>
      {onRemove && (
        <button type="button" className="sbt-remove" aria-label={`Bỏ ${name}`} onClick={onRemove}>
          <X aria-hidden className="size-3.5" />
        </button>
      )}
    </li>
  )
}
