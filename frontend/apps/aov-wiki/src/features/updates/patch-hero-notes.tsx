import { changeKindLabel, changeKindRank, changeKindTone } from "@aov/ui/lib/change-kinds"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { useCallback, useState } from "react"
import { Link } from "react-router"
import { ChangeDisclosure, ChangeKind, ChangeList } from "../../components/change-list"
import { ChangeReason } from "../../components/change-reason"
import { ChangeTag } from "../../components/change-tag"
import { WikiIcon } from "../../components/wiki-icon"
import { WikiImage } from "../../components/wiki-image"
import { useWikiContext, useWikiText } from "../../context/wiki-context"
import type { HeroDetail } from "../../lib/hero-api"
import type { FormSwitchEntry } from "../../lib/hero-form-index"
import type { PatchChangeRow } from "../../lib/updates-api"
import { PatchFormSwitch } from "./patch-form-switch"
import { HeroPatchVideoButton } from "./patch-videos"
import "./patch-hero-notes.css"

/** A hero's row with what its notes need: the hero as of this update, its name, its pictures and its place on the page. */
export interface HeroEntry {
  key: string
  id: string
  name: string
  kind?: string | null
  /** The round head picture. */
  image?: string
  /** The tall card picture, for the head of the page. */
  portrait?: string
  /** The splash art, washed across the top of the hero's card. */
  splash?: string
  row: PatchChangeRow
  hero?: HeroDetail
  summary: string
  /** How the change set brings its hero into the game, when it does: the hero's release, or a new form of it. */
  launch?: string | null
  /** The page the card opens, when it is not the hero's own: a form's place on its hero's page. */
  page?: string
  /** For a form of a hero with forms (ADR-024), every form of that hero, for the switch under the card's name. */
  forms?: FormSwitchEntry[]
  /** The change set of the part a hero's forms share, which has no pictures of its own. */
  shared?: boolean
  /** The hero holding the form (or the shared part), and the form's place among its hero's, to keep forms together. */
  holder?: string
  formOrder?: number
}

function HeroNotes({
  entry,
  variantId,
  showSummary,
  open,
  onToggle,
  onLongChange,
  hidden,
  cards,
}: {
  entry: HeroEntry
  variantId: string
  /** The card of each hero this patch changed and the reader can see, by hero id, for the form switch. */
  cards: ReadonlyMap<string, string>
  /** False when every hero of the update carries the same sentence, which the section then says once. */
  showSummary: boolean
  open: boolean
  onToggle: () => void
  onLongChange: (long: boolean) => void
  /** Left out by the kind filter: kept on the page so its place and its open state stay. */
  hidden: boolean
}) {
  const scope = useWikiContext()
  const layout = usePageLayout()
  const text = useWikiText()
  const { row, hero, name, kind } = entry
  const variant = scope.options?.patches.find((patch) => patch.id === variantId)
  const count = row.changes?.length ?? 0
  const page = entry.page ?? (hero ? scope.href(`/hero/${hero.code}`) : null)
  const nameId = `${entry.id}-name`
  const face = entry.image ? <WikiImage frameWidth={64} src={entry.image} alt="" /> : name.charAt(0)
  return (
    <article
      className="wiki-patch-hero"
      id={entry.id}
      tabIndex={-1}
      aria-labelledby={nameId}
      data-tone={kind ? changeKindTone(kind) : undefined}
      hidden={hidden}
    >
      <header className="wiki-patch-hero-head">
        {entry.splash && (
          <span className="wiki-patch-hero-splash" aria-hidden="true">
            <WikiImage className="wiki-patch-hero-splash-art" frameWidth={768} src={entry.splash} alt="" />
          </span>
        )}
        {page ? (
          // The name beside it is the link readers and screen readers use; the picture is a second way to press it.
          <Link to={page} className="wiki-patch-hero-face" tabIndex={-1} aria-hidden="true">
            {face}
          </Link>
        ) : (
          <span className="wiki-patch-hero-face" aria-hidden="true">
            {face}
          </span>
        )}
        <div>
          <h3 id={nameId}>{page ? <Link to={page}>{name}</Link> : name}</h3>
          <p className="wiki-patch-hero-meta">
            {entry.shared && <span>{text("Phần chung của các dạng", "Shared by every form")}</span>}
            {entry.launch && kind !== entry.launch && <ChangeKind kind={entry.launch} />}
            {kind && (
              <>
                {row.overallKind && <span className="sr-only">{text("Tổng thể", "Overall")}:</span>}
                <ChangeKind kind={kind} />
              </>
            )}
            {count > 0 && <span>{text(`${count} thay đổi`, count === 1 ? "1 change" : `${count} changes`)}</span>}
            <HeroPatchVideoButton variantId={variantId} heroId={row.heroId ?? hero?.id} />
          </p>
          {entry.forms && (
            <PatchFormSwitch forms={entry.forms} current={entry.shared ? undefined : row.heroId} cards={cards} />
          )}
        </div>
        {page && layout === "wide" && (
          <Link className="wiki-patch-hero-page" to={page} tabIndex={-1}>
            {text("Trang tướng", "Hero page")}
            <WikiIcon name="arrow" size={14} />
          </Link>
        )}
      </header>
      <div className="wiki-patch-hero-body">
        {showSummary && entry.summary && <p lang={row.actualLocale ?? undefined}>{entry.summary}</p>}
        <ChangeReason reason={row.reason} />
        {count > 0 && (
          <ChangeDisclosure count={count} open={open} onToggle={onToggle} onLongChange={onLongChange}>
            <ChangeList
              changes={row.changes ?? []}
              hero={hero}
              overallKind={kind}
              kindMark={(change) => <ChangeTag kind={change} />}
              skillAction={
                hero && page
                  ? (key) => (
                      <Link
                        className="wiki-change-skill-link"
                        to={`${page}?${variant && !variant.isCurrent ? `season=${variant.seasonId}&patch=${variantId}&` : ""}skill=${encodeURIComponent(key)}#wiki-kit-title`}
                      >
                        {layout === "compact"
                          ? text("Xem kỹ năng", "See ability")
                          : text("Xem kỹ năng đầy đủ", "See full ability")}
                        <WikiIcon name="arrow" size={14} />
                      </Link>
                    )
                  : undefined
              }
            />
          </ChangeDisclosure>
        )}
      </div>
    </article>
  )
}

/**
 * The heroes of a patch: a chip per kind of change that shows only those heroes, a way to open every long list of
 * changes at once, and a card per hero with its splash art washed across its head.
 */
export function PatchHeroes({
  id,
  title,
  heroes,
  variantId,
  sharedSummary,
}: {
  id: string
  title: string
  heroes: HeroEntry[]
  variantId: string
  /** One sentence every hero of the update carries, said once under the title. */
  sharedSummary: string
}) {
  const { locale } = useWikiContext()
  const text = useWikiText()
  const [kindFilter, setKindFilter] = useState<string | null>(null)
  const kinds = [...new Set(heroes.map((entry) => entry.kind ?? "UPDATED"))].sort(
    (a, b) => changeKindRank(a) - changeKindRank(b),
  )
  const countOf = (kind: string) => heroes.filter((entry) => (entry.kind ?? "UPDATED") === kind).length
  const [openHeroes, setOpenHeroes] = useState<ReadonlySet<string>>(new Set())
  const [longHeroes, setLongHeroes] = useState<ReadonlySet<string>>(new Set())
  const toggleHero = (key: string) =>
    setOpenHeroes((current) => {
      const next = new Set(current)
      if (!next.delete(key)) next.add(key)
      return next
    })
  const markLong = useCallback(
    (key: string, long: boolean) =>
      setLongHeroes((current) => {
        if (current.has(key) === long) return current
        const next = new Set(current)
        if (long) next.add(key)
        else next.delete(key)
        return next
      }),
    [],
  )
  const longKeys = heroes.filter((entry) => longHeroes.has(entry.key)).map((entry) => entry.key)
  const shownHere = (entry: HeroEntry) => !kindFilter || (entry.kind ?? "UPDATED") === kindFilter
  // A form's switch opens the card of another form this patch changed, while the kind filter shows it.
  const cards = new Map(
    heroes.flatMap((entry) =>
      entry.row.heroId && !entry.shared && shownHere(entry) ? [[entry.row.heroId, entry.id]] : [],
    ),
  )
  const allOpen = longKeys.length > 0 && longKeys.every((key) => openHeroes.has(key))

  return (
    <section id={id} tabIndex={-1} className="wiki-patch-section" aria-labelledby={`${id}-title`}>
      <header className="wiki-updates-heading">
        <div>
          <h2 id={`${id}-title`}>
            {title} <small>{heroes.length}</small>
          </h2>
          {sharedSummary && <p lang={heroes[0]?.row.actualLocale ?? undefined}>{sharedSummary}</p>}
        </div>
        {longKeys.length > 0 && (
          <button
            type="button"
            className="wiki-patch-expand"
            aria-pressed={allOpen}
            onClick={() => setOpenHeroes(allOpen ? new Set() : new Set(longKeys))}
          >
            {allOpen ? text("Thu gọn tất cả", "Collapse all") : text("Mở rộng tất cả", "Expand all")}
          </button>
        )}
      </header>
      {kinds.length > 1 && (
        <div className="wiki-patch-filter" role="group" aria-label={text("Lọc theo loại thay đổi", "Filter by kind")}>
          <button type="button" aria-pressed={!kindFilter} onClick={() => setKindFilter(null)}>
            {text("Tất cả", "All")} <b>{heroes.length}</b>
          </button>
          {kinds.map((kind) => (
            <button
              key={kind}
              type="button"
              aria-pressed={kindFilter === kind}
              onClick={() => setKindFilter(kindFilter === kind ? null : kind)}
            >
              <ChangeTag kind={kind} />
              <span className="sr-only">{changeKindLabel(kind, locale)}</span>
              <b>{countOf(kind)}</b>
            </button>
          ))}
        </div>
      )}
      <div className="wiki-patch-heroes">
        {heroes.map((entry) => (
          <HeroNotes
            key={entry.key}
            entry={entry}
            variantId={variantId}
            showSummary={!sharedSummary}
            open={openHeroes.has(entry.key)}
            onToggle={() => toggleHero(entry.key)}
            onLongChange={(long) => markLong(entry.key, long)}
            hidden={!shownHere(entry)}
            cards={cards}
          />
        ))}
      </div>
    </section>
  )
}
