import { useRef, useState, type ReactElement } from "react"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { changeKindIcon, changeKindIcons } from "@aov/ui/components/change-kind-icons"
import { HoverCard, HoverCardContent, HoverCardTrigger } from "@aov/ui/components/hover-card"
import { referenceTranslation } from "@aov/ui/lib/entity-rich-text"
import { isEnglishLocale } from "@aov/ui/lib/locale-text"
import { formatCalendarDate } from "@aov/ui/lib/time-zone"
import { StreamIcon } from "../../../components/stream-icon"
import { StreamImage } from "../../../components/stream-image"
import { useStreamLocale } from "../../../components/stream-locale"
import { WIKI_URL } from "../../../components/stream-shell"
import {
  findWikiPatch,
  patchChangeWord,
  patchHeroGroups,
  vietnamDay,
  wikiPatchUrl,
  type PatchKey,
  type WikiPatch,
} from "../../../lib/patch-peek"
import { wikiCatalogQuery, wikiPatchesQuery, wikiPatchHeroesQuery, wikiPatchQuery } from "../../../lib/reference-api"
import "./entry-peek.css"
import "./patch-peek.css"

/** What the page already knows of a patch: what the card says while the Wiki is read, or where it has no such patch. */
export type KnownPatch = { title?: string | null; day?: string | null; season?: string | null }

/** What happened to the heroes of a group, in Vietnamese and in English. */
const KIND_NAMES: Record<string, readonly [string, string]> = {
  RELEASE: ["Tướng mới", "New heroes"],
  ADDED: ["Mới", "Added"],
  REWORK: ["Làm lại", "Reworks"],
  BUFF: ["Tăng sức mạnh", "Buffs"],
  NERF: ["Giảm sức mạnh", "Nerfs"],
  ADJUSTMENT: ["Điều chỉnh", "Adjustments"],
  BALANCE: ["Cân bằng", "Balance"],
  UPDATED: ["Cập nhật", "Updates"],
  REMOVED: ["Đã gỡ", "Removed"],
  FIX: ["Sửa lỗi", "Fixes"],
}

/**
 * The Wiki's mark of a kind of change (its `ChangeKindMark`): the shared change icon in a soft disc of the kind's colour,
 * a rising line for a buff (red) and a falling one for a nerf (green). A kind without a mark of its own reads as an
 * adjustment.
 */
function KindMark({ kind }: { kind: string }) {
  const Icon = changeKindIcon(kind) ?? changeKindIcons.ADJUSTMENT
  return (
    <span className="tn-patch-mark" aria-hidden="true">
      <Icon size={12} strokeWidth={2.75} />
    </span>
  )
}

const LONG_DAY: Intl.DateTimeFormatOptions = { day: "numeric", month: "short", year: "numeric" }

const WIKI_MARK = new URL("images/mole-logo-v4.png", `${WIKI_URL.replace(/\/$/, "")}/`).href

/** The Wiki's patch a key names: by its id where a plan names it, else from the Wiki's list by variant or code. */
function useWikiPatch(key: PatchKey, languageTag: string) {
  const byId = useQuery({ ...wikiPatchQuery(key.id ?? "", languageTag), enabled: !!key.id })
  const list = useQuery({ ...wikiPatchesQuery(languageTag), enabled: !key.id })
  const patch: WikiPatch | null = key.id ? (byId.data ?? null) : findWikiPatch(list.data, key)
  return { patch, pending: key.id ? byId.isPending : list.isPending }
}

/** The heroes a patch changed, as faces with their names, grouped by what happened to them. */
function PatchHeroes({ patch }: { patch: WikiPatch }) {
  const { text, languageTag } = useStreamLocale()
  const rows = useQuery(wikiPatchHeroesQuery(patch, languageTag))
  const catalog = useQuery(wikiCatalogQuery(languageTag))
  if (rows.isPending) return <i className="tn-entry-wait" aria-hidden="true" />
  if (rows.isError) return null
  const groups = patchHeroGroups(rows.data)
  if (!groups.length) return <p className="tn-patch-card-none">{text("Không đổi tướng nào.", "No hero changes.")}</p>
  const count = groups.reduce((sum, group) => sum + group.heroes.length, 0)
  const hero = (id: string, code: string | null) => {
    const entity = catalog.data?.find((entry) => entry.kind === "hero" && entry.id === id)
    const name = (entity && referenceTranslation(entity, languageTag)?.name) || code || id
    return { name, icon: entity?.icon ?? null }
  }
  return (
    // A patch that touches many heroes scrolls within the card, and the page stays where it is.
    <div
      className="tn-patch-card-heroes"
      tabIndex={0}
      aria-label={text(`${count} tướng thay đổi`, count === 1 ? "1 hero changed" : `${count} heroes changed`)}
    >
      {groups.map((group) => (
        <section key={group.kind} className="tn-patch-group" data-tone={group.tone}>
          {/* Tagged as the Wiki tags a change: its mark and one short word, with the kind in full for screen readers. */}
          <h4>
            <KindMark kind={group.kind} />
            <span className="tn-patch-word" aria-hidden="true">
              {patchChangeWord(group.kind, group.tone)}
            </span>
            <span className="sr-only">{KIND_NAMES[group.kind] ? text(...KIND_NAMES[group.kind]) : group.kind}</span>
            <small>{group.heroes.length}</small>
          </h4>
          <ul>
            {group.heroes.map(({ id, code, forms }) => {
              const { name, icon } = hero(id, code)
              // A hero standing for its forms shows each form's own face, as the game tells them apart; its own face
              // is one form's.
              const faces = forms.length && forms[0] !== id ? forms.map((form) => hero(form, null)) : [{ name, icon }]
              return (
                <li key={id}>
                  <span className="tn-patch-faces">
                    {faces.map((face) => (
                      <StreamImage key={face.name} src={face.icon} name={face.name} />
                    ))}
                  </span>
                  {name}
                </li>
              )
            })}
          </ul>
        </section>
      ))}
    </div>
  )
}

/** What the card says of a patch: its day, season and name, the Wiki's summary, the heroes it changed, and its page. */
function PatchCard({ patchKey, known }: { patchKey: PatchKey; known: KnownPatch }) {
  const { text, languageTag } = useStreamLocale()
  const { patch, pending } = useWikiPatch(patchKey, languageTag)
  const day = (patch && vietnamDay(patch)) || known.day || null
  // English reads "Nov 26, 2026"; Vietnamese keeps its own 26/11/2026.
  const date = day && formatCalendarDate(day, isEnglishLocale(languageTag) ? LONG_DAY : undefined, languageTag)
  const title =
    patch?.title ||
    known.title ||
    (date ? text(`Bản ${date}`, `Patch of ${date}`) : text("Bản cập nhật", "Game update"))
  const code = patch?.code ?? patchKey.code ?? null
  const summary = patch?.summary?.trim()
  return (
    <div className="tn-entry tn-patch-card" data-kind="patch">
      <div className="tn-entry-head">
        <span className="tn-patch-day" aria-hidden="true">
          {day ? (
            <>
              <b>{formatCalendarDate(day, { day: "numeric" }, languageTag)}</b>
              <small>{formatCalendarDate(day, { month: "short" }, languageTag)}</small>
            </>
          ) : (
            <StreamIcon name="calendar" size={22} />
          )}
        </span>
        <span className="tn-entry-words">
          <small>
            {[text("Bản cập nhật", "Game update"), known.season || (day && day.slice(0, 4))].filter(Boolean).join(" ")}
          </small>
          <b>{title}</b>
          {date && <span className="tn-patch-card-on">{text(`Ra mắt ${date}`, `Out ${date}`)}</span>}
        </span>
      </div>
      {summary && <p className="tn-patch-card-summary">{summary}</p>}
      {patch ? <PatchHeroes patch={patch} /> : pending && <i className="tn-entry-wait" aria-hidden="true" />}
      {code && (patch || !pending) && (
        <a className="tn-entry-wiki" href={wikiPatchUrl(WIKI_URL, code, languageTag)} target="_blank" rel="noopener">
          <img src={WIKI_MARK} alt="" width={20} height={20} />
          {text("Xem trên Wiki", "Open on the Wiki")}
          <StreamIcon name="external" size={14} />
        </a>
      )}
    </div>
  )
}

/**
 * A patch that shows its card when pointed at, with the way to its page on the Wiki: the same card as an item's, so a
 * patch never leaves the page on a press. A finger, which cannot point, opens the card with a tap. The Wiki is read as
 * soon as the pointer reaches the patch, so the card is mostly ready by the time it opens.
 */
export function PatchPeek({
  patchKey,
  known,
  children,
}: {
  patchKey: PatchKey
  known: KnownPatch
  children: ReactElement
}) {
  const [open, setOpen] = useState(false)
  const finger = useRef(false)
  const client = useQueryClient()
  const { languageTag } = useStreamLocale()
  const ahead = () => {
    if (patchKey.id) void client.prefetchQuery(wikiPatchQuery(patchKey.id, languageTag))
    else void client.prefetchQuery(wikiPatchesQuery(languageTag))
  }
  return (
    <HoverCard open={open} onOpenChange={setOpen} openDelay={320} closeDelay={140}>
      <HoverCardTrigger
        asChild
        onPointerEnter={ahead}
        onFocus={ahead}
        onPointerDown={(event) => {
          finger.current = event.pointerType !== "mouse"
        }}
        onClick={() => {
          if (!finger.current || open) return
          setOpen(true)
        }}
      >
        {children}
      </HoverCardTrigger>
      <HoverCardContent
        align="start"
        sideOffset={8}
        collisionPadding={12}
        className="tn-entry-popup tn-patch-popup"
        onClick={(event) => event.stopPropagation()}
      >
        <PatchCard patchKey={patchKey} known={known} />
      </HoverCardContent>
    </HoverCard>
  )
}
