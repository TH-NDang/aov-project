import { useMemo } from "react"
import type { EntityIconResolver } from "@aov/ui/components/entity-reference-icon"
import { createReferenceSearchIndex, type ReferenceSearchIndex } from "@aov/ui/lib/entity-rich-text-editor"
import { referenceTranslation, type EntityReference } from "@aov/ui/lib/entity-rich-text"
import type { RunningTextReferences } from "@aov/ui/lib/running-text"
import { DATA_LOCALE } from "@aov/ui/lib/running-text-names"
import { useStreamReferences } from "@/features/terminology/use-stream-references"
import { canBeSubject, subjectKeyOf } from "../model/post-desk-model"

/** Everything a post can be about, as Stream names it: found by `kind:id`, searched by name, drawn with its picture. */
export type PostNames = {
  /** Null until the lists are read. */
  references: RunningTextReferences | null
  of: (key: string) => EntityReference | undefined
  index: ReferenceSearchIndex
  resolveIcon: EntityIconResolver
  loading: boolean
  failed: boolean
  retry: () => void
}

/** The name of a subject as the desk shows it. */
export const subjectName = (entity: EntityReference) => referenceTranslation(entity, DATA_LOCALE)?.name ?? entity.id

/** Read once for the whole desk, so each row finds its tags without walking the lists again. */
export function usePostNames(): PostNames {
  const { references, resolveIcon, loading, failed, retry } = useStreamReferences(DATA_LOCALE)
  const subjects = useMemo(() => (references?.entities ?? []).filter(canBeSubject), [references])
  const keyed = useMemo(
    () => new Map(subjects.map((entity) => [subjectKeyOf(entity).toLowerCase(), entity])),
    [subjects],
  )
  const index = useMemo(() => createReferenceSearchIndex(subjects, DATA_LOCALE, DATA_LOCALE), [subjects])
  return {
    references: references || null,
    of: (key) => keyed.get(key.toLowerCase()),
    index,
    resolveIcon,
    loading,
    failed,
    retry,
  }
}
