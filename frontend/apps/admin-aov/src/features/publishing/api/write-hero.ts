import type { createPublishingApi } from "@/lib/api/publishing-api"
import type { Cause, Content, HeroNotes, Revision, Section } from "@/lib/hero-types"
import { publishOwn, standing, type SavedTo } from "@/lib/version-writes"
import type { PublicationOverview } from "./publication-overview"

export type HeroWrites = Pick<
  ReturnType<typeof createPublishingApi>,
  "revisions" | "read" | "fork" | "save" | "saveNotes" | "publish" | "discard"
>

/** The parts of a hero a change writes; notes are saved apart from the sections. */
interface HeroChange {
  sections: { section: Section; content: NonNullable<Content[Section]> }[]
  notes?: { locale: string; notes: HeroNotes }[]
}

/**
 * Changes a published hero from a page that is not the hero's own, as one version. A draft someone has open takes the
 * change and is not published.
 */
export async function writeHero(
  api: HeroWrites,
  heroId: string,
  { cause, note, patches }: { cause: Cause; note: string; patches: PublicationOverview },
  change: (content: Content) => HeroChange,
): Promise<SavedTo> {
  const { published, draft: open } = standing(await api.revisions(heroId), patches)
  const { content } = await api.read(heroId, (open ?? published).id)
  const { sections, notes = [] } = change(content)
  let draft: Revision = open ?? (await api.fork(published, cause, null))
  const write = async () => {
    for (const part of sections) draft = await api.save(draft, part.section, part.content, note)
    for (const { locale, notes: words } of notes) draft = await api.saveNotes(draft, locale, words, note)
  }
  if (open) {
    await write()
    return "draft"
  }
  await publishOwn(
    async () => {
      await write()
      await api.publish(draft, note)
    },
    () => api.discard(draft),
  )
  return "published"
}
