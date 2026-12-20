import type { ShopPlace } from "./patch-shop"

/** The developer's reason for a hero's changes, as the official notes give it, in the language it was found in. */
export interface ChangeReason {
  text: string
  locale: string
  version: number
}

/** A picture a change row carries itself, for a hero or an entry that is not out yet (ADR-052). */
export interface ChangePicture {
  currentVersion?: { url: string } | null
}

export interface PublishedChange {
  id?: string
  changeSetId?: string
  confirmed?: boolean
  summary?: string | null
  actualLocale?: string | null
  /** Left out when the official notes give no reason for the hero. */
  reason?: ChangeReason | null
  /** The page an armory record was written from; a hero's change cites its patch's links instead (ADR-016). */
  sourceUrl?: string | null
  /** The hero joined the game in this update (ADR-016). */
  introducesHero?: boolean
  /**
   * `icon` and `shopPositions` (where that patch's shop sells an item) come with the test server's rows only: an entry
   * that is not out yet has no armory record to read them from.
   */
  subject?: { id: string; code: string; displayName?: string; icon?: ChangePicture; shopPositions?: ShopPlace[] }
  patchVariantId?: string
  changeKinds?: string[]
  heroId?: string
  heroCode?: string
  /** The hero that holds this hero as a form, with the form's key (ADR-024); left out for a hero without a holder. */
  holderId?: string
  holderCode?: string
  formKey?: string
  spellId?: string
  code?: string
  name?: string
  overallKind?: string
  changes?: { type: string }[]
  /** The pictures of a hero the test server introduces, by role; left out for a hero that is already out. */
  media?: { HEAD?: ChangePicture; PORTRAIT?: ChangePicture; SPLASH?: ChangePicture }
}

export function publishedNotesForSubject(rows: PublishedChange[], id: string) {
  return rows.filter(
    (row) => (row.subject?.id === id && row.confirmed === true && !!changeKind(row)) || row.spellId === id,
  )
}

export function changeKind(row: PublishedChange): string | undefined {
  if (row.subject) {
    const kinds = row.changeKinds?.filter((kind) => kind !== "DATA_BASELINE") ?? []
    return kinds.length > 1 ? "ADJUSTMENT" : kinds[0]
  }
  if (row.spellId) return "REMOVED"
  if (row.heroId) return row.overallKind || (row.changes?.length ? "UPDATED" : undefined)
}

/** The pictures of a row's hero: those of the hero's own page when it has one, else those the row carries. */
export function changedHeroArt(row: Pick<PublishedChange, "media">, published?: PublishedChange["media"]) {
  const media = published ?? row.media
  const portrait = media?.PORTRAIT?.currentVersion?.url
  return {
    image: media?.HEAD?.currentVersion?.url ?? portrait,
    portrait,
    splash: media?.SPLASH?.currentVersion?.url,
  }
}

export function changedSubjects(rows: PublishedChange[]) {
  const subjects = new Map<string, { id: string; name?: string; kind: string }>()
  for (const row of rows) {
    const id = row.subject?.id ?? row.heroId ?? row.spellId
    const kind = changeKind(row)
    if (!id || !kind) continue
    const previous = subjects.get(id)
    const name = row.subject?.displayName || row.name || previous?.name || row.code || row.heroCode
    subjects.set(id, { id, name, kind: previous && previous.kind !== kind ? "ADJUSTMENT" : kind })
  }
  return subjects
}
