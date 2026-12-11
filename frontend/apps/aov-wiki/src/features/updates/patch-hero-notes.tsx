import { changeKindLabel, changeKindTone } from "@aov/ui/lib/change-kinds"
import { groupKinds } from "@aov/ui/lib/hero-form-changes"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { useCallback, useState } from "react"
import { Link } from "react-router"
import { ChangeKind } from "../../components/change-list"
import { ChangeTag } from "../../components/change-tag"
import { FormFaces } from "../../components/form-faces"
import { FormTags } from "../../components/form-tags"
import { WikiIcon } from "../../components/wiki-icon"
import { WikiImage } from "../../components/wiki-image"
import { useWikiContext, useWikiText } from "../../context/wiki-context"
import { HeroPartBody, HeroPartHead, type HeroPart } from "./patch-hero-part"
import { HeroPatchVideoButton } from "./patch-videos"
import "./patch-hero-notes.css"

/**
 * A hero's card in a patch's notes: the hero as readers know it, with its pictures, its place on the page, and its
 * change sets as parts. A hero has one part; a hero with forms (ADR-024) has one per form it changed, after the part
 * shared by its forms when that changed too.
 */
export interface HeroEntry {
  key: string
  id: string
  heroId: string
  name: string
  /** The strongest kind among its parts. */
  kind?: string | null
  /** Every kind its parts took, strongest first. */
  kinds: string[]
  /** The round head picture. */
  image?: string
  /** For a hero with forms whose card speaks of several (ADR-024), each form's own head picture, side by side. */
  images?: string[]
  /** For a hero with forms, every form's own head picture, which stands for the part they share. */
  formImages?: string[]
  /** The tall card picture, for the head of the page. */
  portrait?: string
  /** For a card of several forms, each form's own tall card picture, side by side. */
  portraits?: string[]
  /** The splash art, washed across the top of the hero's card. */
  splash?: string
  page: string | null
  parts: HeroPart[]
}

function HeroNotes({
  entry,
  variantId,
  showSummary,
  openParts,
  onToggle,
  onLongChange,
  hidden,
}: {
  entry: HeroEntry
  variantId: string
  /** False when every hero of the update carries the same sentence, which the section then says once. */
  showSummary: boolean
  openParts: ReadonlySet<string>
  onToggle: (key: string) => void
  onLongChange: (key: string, long: boolean) => void
  /** Left out by the kind filter: kept on the page so its place and its open state stay. */
  hidden: boolean
}) {
  const layout = usePageLayout()
  const text = useWikiText()
  const { name, kind, page, parts } = entry
  // A card of one part says the part's kind beside the name; a card of several names each part above its notes.
  const single = parts.length === 1 ? parts[0] : undefined
  const count = parts.reduce((total, part) => total + (part.row.changes?.length ?? 0), 0)
  const nameId = `${entry.id}-name`
  const face =
    entry.images || entry.image ? <FormFaces images={entry.images ?? [entry.image]} frameWidth={64} /> : name.charAt(0)
  return (
    <article
      className="wiki-patch-hero"
      id={entry.id}
      tabIndex={-1}
      aria-labelledby={nameId}
      data-tone={kind && entry.kinds.length === 1 ? changeKindTone(kind) : undefined}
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
          <h3 id={nameId}>
            {page ? <Link to={page}>{name}</Link> : name}
            {single?.form && <FormTags forms={[single.form]} pictures={false} className="wiki-patch-hero-forms" />}
          </h3>
          <p className="wiki-patch-hero-meta">
            {single ? (
              <>
                {single.row.overallKind && <span className="sr-only">{text("Tổng thể", "Overall")}:</span>}
                <ChangeKind kind={single.kind} />
              </>
            ) : (
              entry.kinds.map((each) => <ChangeKind key={each} kind={each} />)
            )}
            {count > 0 && <span>{text(`${count} thay đổi`, count === 1 ? "1 change" : `${count} changes`)}</span>}
            {single && <HeroPatchVideoButton variantId={variantId} heroId={single.row.heroId ?? single.hero?.id} />}
          </p>
        </div>
        {page && layout === "wide" && (
          <Link className="wiki-patch-hero-page" to={page} tabIndex={-1}>
            {text("Trang tướng", "Hero page")}
            <WikiIcon name="arrow" size={14} />
          </Link>
        )}
      </header>
      <div className="wiki-patch-hero-body">
        {parts.map((part) =>
          single ? (
            <HeroPartBody
              key={part.key}
              part={part}
              variantId={variantId}
              showSummary={showSummary}
              open={openParts.has(part.key)}
              onToggle={() => onToggle(part.key)}
              onLongChange={(long) => onLongChange(part.key, long)}
            />
          ) : (
            <section key={part.key} className="wiki-patch-hero-part">
              <HeroPartHead part={part} variantId={variantId} />
              <HeroPartBody
                part={part}
                variantId={variantId}
                showSummary={showSummary}
                open={openParts.has(part.key)}
                onToggle={() => onToggle(part.key)}
                onLongChange={(long) => onLongChange(part.key, long)}
              />
            </section>
          ),
        )}
      </div>
    </article>
  )
}

/**
 * The heroes of a patch: a chip per kind of change that shows only those heroes, a way to open every long list of
 * changes at once, and a card per hero with its splash art washed across its head. A hero with forms is one card that
 * stands under every kind its forms took.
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
  const kinds = groupKinds(heroes.flatMap((entry) => entry.kinds))
  const countOf = (kind: string) => heroes.filter((entry) => entry.kinds.includes(kind)).length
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
  const longKeys = heroes.flatMap((entry) => entry.parts.map((part) => part.key)).filter((key) => longHeroes.has(key))
  const allOpen = longKeys.length > 0 && longKeys.every((key) => openHeroes.has(key))

  return (
    <section id={id} tabIndex={-1} className="wiki-patch-section" aria-labelledby={`${id}-title`}>
      <header className="wiki-updates-heading">
        <div>
          <h2 id={`${id}-title`}>
            {title} <small>{heroes.length}</small>
          </h2>
          {sharedSummary && <p lang={heroes[0]?.parts[0]?.row.actualLocale ?? undefined}>{sharedSummary}</p>}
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
            openParts={openHeroes}
            onToggle={toggleHero}
            onLongChange={markLong}
            hidden={!!kindFilter && !entry.kinds.includes(kindFilter)}
          />
        ))}
      </div>
    </section>
  )
}
