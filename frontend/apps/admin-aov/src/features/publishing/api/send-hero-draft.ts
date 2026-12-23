import { draftRepository, type DraftValue } from "@/app/drafts/draft-store"
import { errorMessage } from "@/lib/api/errors"
import type { createPublishingApi } from "@/lib/api/publishing-api"
import { SECTIONS, type Cause, type Content, type Preview, type Revision, type Section } from "@/lib/hero-types"
import type { HeroWorkingCopy } from "../model/hero-working-copy"

/** Why a published hero is being changed, which its new version says for good. */
export interface DraftReason {
  cause: Cause
  patchVariantId: string | null
}

/** Hands the edits made on one version to another, unless that one has edits of its own on this device. */
export async function carryHeroEdits(edits: {
  from: string
  to: string
  base: HeroWorkingCopy
  edited: HeroWorkingCopy
  version: number | null
}) {
  await draftRepository.load(edits.to)
  if (draftRepository.slot(edits.to).record) return
  draftRepository.put(
    edits.to,
    edits.base as unknown as DraftValue,
    edits.edited as unknown as DraftValue,
    edits.version,
  )
  await draftRepository.remove(edits.from)
}

interface HeroDraftSending {
  api: Pick<ReturnType<typeof createPublishingApi>, "fork" | "read" | "save">
  /** The version the edits were made on. */
  revision: Revision
  edited: HeroWorkingCopy
  /** The parts that differ from that version. */
  sections: readonly Section[]
  reason: DraftReason
  note: string
  /** Where the edits of a version are kept on this device. */
  keyOf: (revisionId: string) => string
  /** Shows what the server holds, after each step that changed it. */
  onRead: (preview: Preview) => void
}

/**
 * Sends the edits made on this device: a published version gets a draft first, then each changed part is saved into it.
 * After a failure the parts already saved no longer differ from the draft, so sending again carries on with the rest.
 */
export async function sendHeroDraft({
  api,
  revision,
  edited,
  sections,
  reason,
  note,
  keyOf,
  onRead,
}: HeroDraftSending): Promise<Revision> {
  let draft = revision
  if (revision.state !== "DRAFT") {
    draft = await api.fork(revision, reason.cause, reason.patchVariantId)
    const read = await api.read(draft.heroId, draft.id)
    // From here on the edits belong to the draft; they move before anything can fail.
    if (sections.length)
      await carryHeroEdits({
        from: keyOf(revision.id),
        to: keyOf(draft.id),
        base: { content: read.content, notes: {} },
        edited,
        version: draft.version,
      })
    onRead(read)
  }
  if (!sections.length) return draft
  try {
    for (const section of sections) {
      try {
        draft = await api.save(draft, section, edited.content[section] as NonNullable<Content[Section]>, note)
      } catch (failure) {
        throw new Error(`${SECTIONS.find(([key]) => key === section)![2]}: ${errorMessage(failure)}`, {
          cause: failure,
        })
      }
    }
    await draftRepository.remove(keyOf(draft.id))
  } finally {
    onRead(await api.read(draft.heroId, draft.id))
  }
  return draft
}
