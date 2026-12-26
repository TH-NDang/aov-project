import { changeKindLabel, changeKindRank } from "@aov/ui/lib/change-kinds"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { Fragment, useCallback, useEffect, useRef, useState } from "react"
import { Link } from "react-router"
import { ChangeDisclosure, ChangeKind, ChangeList } from "../../components/change-list"
import { ChangeReason, reasonCovers } from "../../components/change-reason"
import { ChangeTag } from "../../components/change-tag"
import { scrollFade } from "../../components/scroll-fade"
import { HeroGlyph } from "../../components/hero-glyph"
import { WikiIcon } from "../../components/wiki-icon"
import { WikiImage } from "../../components/wiki-image"
import { useWikiContext, useWikiText } from "../../context/wiki-context"
import type { HeroDetail } from "../../lib/hero-api"
import { HERO_ROLES, localizedHeroOptions, type HeroRole } from "../../lib/hero-classifications"
import { toldByKit } from "../../lib/new-hero-kit"
import type { PatchPlace } from "../../lib/patch-address"
import { pathAtVersion } from "../../lib/test-build"
import type { PatchChangeRow } from "../../lib/updates-api"
import type { HeroChangeItem } from "../../lib/wiki-change-format"
import { NewHero } from "./new-hero"
import { NewHeroGlance } from "./new-hero-glance"
import { PatchKind, PatchKindChoice } from "./patch-kind"
import { PlaceLink, PlaceShareLink } from "./patch-place-link"
import { PatchPanel } from "./patch-panel"
import { usePatchPlaces, useReadingPlace, useShownWhenNamed } from "./use-patch-place"
import { HeroPatchVideoButton } from "./patch-videos"
import "./patch-hero-notes.css"

/** A hero's row with what its notes need: the hero as of this update, its name, its pictures and its place on the page. */
export interface HeroEntry {
  key: string
  id: string
  spot: PatchPlace
  name: string
  kind?: string | null
  /** The round head picture. */
  image?: string
  /** The tall card picture. */
  portrait?: string
  /** The splash art, washed across the top of the hero's card. */
  splash?: string
  row: PatchChangeRow
  hero?: HeroDetail
  summary: string
  /** How the change set brings its hero into the game, when it does: the hero's release, or a new form of it. */
  launch?: string | null
  /** The role it is grouped under. */
  role?: HeroRole
  /** The page the card opens: the hero's own, or a form's place on its hero's page; none before the hero has one. */
  page?: string
  /** The change set of the part a hero's forms share, which has no pictures of its own. */
  shared?: boolean
  /** The hero holding the form (or the shared part), and the form's place among its hero's, to keep forms together. */
  holder?: string
  formOrder?: number
}

/** A patch of this many heroes or fewer is read through; on a phone, a longer one offers to show one kind alone. */
const READ_THROUGH = 8
/** From this many heroes on, a wide screen lists them beside their notes. */
const LISTED = 4
/** What a patch brings or remakes opens with its art in full; the others with a band of it. */
const SHOWN_WHOLE = new Set(["RELEASE", "NEW_FORM", "REWORK"])

const kindOf = (entry: HeroEntry) => entry.kind ?? "UPDATED"

function HeroNotes({
  entry,
  variantId,
  showSummary,
  open,
  onToggle,
  onLongChange,
  hidden,
}: {
  entry: HeroEntry
  variantId: string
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
  const { named } = usePatchPlaces()
  const { row, hero, name, kind } = entry
  const variant = scope.options?.patches.find((patch) => patch.id === variantId)
  // A hero or form the patch brings in shows its whole kit, so notes that only retell its skills are left out.
  const kit = (entry.launch && hero?.content.skills?.skills) || []
  const introduced = kit.length > 0
  const noted: readonly HeroChangeItem[] = row.changes ?? []
  const changes = noted.filter((change) => !introduced || !toldByKit(change, kit))
  const count = changes.length
  const page = entry.page
  // The abilities are read as this update left them; a page of a patch on test already opens at that patch.
  const abilities = (key: string) => {
    const at = variant && !variant.isCurrent ? { seasonId: variant.seasonId, patchVariantId: variantId } : {}
    const target = pathAtVersion(page ?? "", at)
    return `${target}${target.includes("?") ? "&" : "?"}skill=${encodeURIComponent(key)}#wiki-kit-title`
  }
  const told = showSummary && entry.summary && !reasonCovers(row.reason, entry.summary)
  const reason = <ChangeReason reason={row.reason} />
  const notes = (
    <ChangeList
      changes={changes}
      hero={hero}
      overallKind={kind}
      kindMark={(change) => <ChangeTag kind={change} />}
      skillLink={
        hero && page
          ? (key, _skill, heading) => (
              <Link className="wiki-change-skill-link" to={abilities(key)}>
                {heading}
                <WikiIcon name="chevronRight" size={14} />
              </Link>
            )
          : undefined
      }
    />
  )
  // A phone's card says in a sentence what a new hero is, and the rest opens with its kit in a drawer.
  const glance = introduced && layout !== "wide"
  const later = glance && told
  const nameId = `${entry.id}-name`
  const face = entry.image ? <WikiImage frameWidth={64} src={entry.image} alt="" /> : name.charAt(0)
  return (
    <article
      className="wiki-patch-hero"
      id={entry.id}
      tabIndex={-1}
      aria-labelledby={nameId}
      data-place-host=""
      data-named={named?.id === entry.id || undefined}
      data-whole={(entry.splash && SHOWN_WHOLE.has(kindOf(entry))) || undefined}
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
          <div className="wiki-patch-hero-name">
            <h4 id={nameId}>{page ? <Link to={page}>{name}</Link> : name}</h4>
            {introduced && hero?.content.profile?.title && (
              <span className="wiki-patch-hero-title">{hero.content.profile.title}</span>
            )}
            <PlaceShareLink place={entry.spot} name={name} />
          </div>
          <p className="wiki-patch-hero-meta">
            {entry.shared && <span>{text("Phần chung của các dạng", "Shared by every form")}</span>}
            {entry.launch && kind !== entry.launch && <ChangeKind kind={entry.launch} />}
            {kind && (
              <>
                {row.overallKind && <span className="sr-only">{text("Tổng thể", "Overall")}:</span>}
                <ChangeKind kind={kind} />
              </>
            )}
            {count > 0 && !introduced && (
              <span>{text(`${count} thay đổi`, count === 1 ? "1 change" : `${count} changes`)}</span>
            )}
            <HeroPatchVideoButton variantId={variantId} heroId={row.heroId ?? hero?.id} />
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
        {told && <p lang={row.actualLocale ?? undefined}>{entry.summary}</p>}
        {!later && reason}
        {count > 0 && !later && (
          <ChangeDisclosure count={count} open={open} onToggle={onToggle} onLongChange={onLongChange}>
            {notes}
          </ChangeDisclosure>
        )}
        {introduced && hero && !glance && <NewHero hero={hero} pathOf={page ? abilities : undefined} />}
        {glance && hero && (
          <NewHeroGlance hero={hero} name={name} page={page} pathOf={page ? abilities : undefined}>
            {later && reason}
            {later && count > 0 && notes}
          </NewHeroGlance>
        )}
      </div>
    </article>
  )
}

/**
 * The heroes of a patch beside their notes, by kind of change and then by role, whose sign closes each line: the one
 * being read is lit, a press goes to its notes, and a kind's heading shows only the heroes of that kind until it is pressed again.
 */
function HeroRail({
  groups,
  filter,
  onFilter,
}: {
  groups: readonly { kind: string; heroes: readonly HeroEntry[] }[]
  filter: string | null
  onFilter: (kind: string | null) => void
}) {
  const { locale } = useWikiContext()
  const text = useWikiText()
  const roles = new Map(localizedHeroOptions(HERO_ROLES, locale).map((role) => [role.value, role]))
  const { named } = usePatchPlaces()
  const list = useRef<HTMLElement>(null)
  const [watched] = useState(() => (rail: HTMLElement | null) => {
    list.current = rail
    return scrollFade(rail)
  })
  const reading = useReadingPlace(
    groups.flatMap(({ heroes }) => heroes.map((entry) => entry.id)),
    named?.id,
  )
  // A list longer than the screen follows the reader, without moving the page.
  useEffect(() => {
    const rail = list.current
    const lit = rail?.querySelector<HTMLElement>("[aria-current]")
    if (!rail || !lit || rail.scrollHeight <= rail.clientHeight) return
    const top = lit.offsetTop - rail.clientHeight / 2
    rail.scrollTo({ top, behavior: "smooth" })
  }, [reading])
  return (
    <nav
      ref={watched}
      className="wiki-patch-rail wiki-scroll-fade"
      aria-label={text("Tướng trong bản này", "Heroes in this update")}
    >
      {groups.map(({ kind, heroes }) => (
        <div key={kind} data-left-out={(filter && filter !== kind) || undefined}>
          <PatchKindChoice
            kind={kind}
            count={heroes.length}
            aria-pressed={groups.length > 1 ? filter === kind : undefined}
            disabled={groups.length < 2}
            onClick={() => onFilter(filter === kind ? null : kind)}
          />
          <ul>
            {heroes.map((entry) => {
              const role = entry.role && roles.get(entry.role)
              return (
                <li key={entry.id}>
                  <PlaceLink
                    place={entry.spot}
                    title={role?.label}
                    aria-current={entry.id === reading ? "location" : undefined}
                  >
                    <span aria-hidden="true">
                      {entry.image ? <WikiImage frameWidth={64} src={entry.image} alt="" /> : entry.name.charAt(0)}
                    </span>
                    {entry.name}
                    {role && <HeroGlyph name={role.glyph} className="wiki-patch-rail-role" />}
                  </PlaceLink>
                </li>
              )
            })}
          </ul>
        </div>
      ))}
    </nav>
  )
}

/**
 * The heroes of a patch by kind of change, a card each with its splash art across its head. A wide screen lists them beside the cards; on
 * a phone a long patch has a chip per kind of change, which shows only those heroes. One button opens every long list
 * of changes at once.
 */
export function PatchHeroes({
  heroes,
  variantId,
  sharedSummary,
}: {
  heroes: HeroEntry[]
  variantId: string
  /** One sentence every hero of the update carries, said once under the title. */
  sharedSummary: string
}) {
  const { locale } = useWikiContext()
  const text = useWikiText()
  const wide = usePageLayout() === "wide"
  const [kindFilter, setKindFilter] = useState<string | null>(null)
  const kinds = [...new Set(heroes.map(kindOf))].sort((a, b) => changeKindRank(a) - changeKindRank(b))
  const groups = kinds.map((kind) => ({ kind, heroes: heroes.filter((entry) => kindOf(entry) === kind) }))
  const railed = wide && heroes.length >= LISTED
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
  useShownWhenNamed(heroes, (entry) => {
    setKindFilter(null)
    setOpenHeroes((current) => new Set(current).add(entry.key))
  })
  const longKeys = heroes.filter((entry) => longHeroes.has(entry.key)).map((entry) => entry.key)
  const shownHere = (entry: HeroEntry) => !kindFilter || kindOf(entry) === kindFilter
  const allOpen = longKeys.length > 0 && longKeys.every((key) => openHeroes.has(key))

  return (
    <PatchPanel
      part="hero"
      note={sharedSummary && <p lang={heroes[0]?.row.actualLocale ?? undefined}>{sharedSummary}</p>}
      action={
        longKeys.length > 0 && (
          <button
            type="button"
            className="wiki-patch-expand"
            aria-pressed={allOpen}
            onClick={() => setOpenHeroes(allOpen ? new Set() : new Set(longKeys))}
          >
            {allOpen ? text("Thu gọn tất cả", "Collapse all") : text("Mở rộng tất cả", "Expand all")}
          </button>
        )
      }
    >
      {!wide && kinds.length > 1 && heroes.length > READ_THROUGH && (
        <div className="wiki-patch-filter" role="group" aria-label={text("Lọc theo loại thay đổi", "Filter by kind")}>
          <button type="button" aria-pressed={!kindFilter} onClick={() => setKindFilter(null)}>
            {text("Tất cả", "All")} <b>{heroes.length}</b>
          </button>
          {groups.map(({ kind, heroes: held }) => (
            <button
              key={kind}
              type="button"
              aria-pressed={kindFilter === kind}
              onClick={() => setKindFilter(kindFilter === kind ? null : kind)}
            >
              <ChangeTag kind={kind} />
              <span className="sr-only">{changeKindLabel(kind, locale)}</span>
              <b>{held.length}</b>
            </button>
          ))}
        </div>
      )}
      <div className="wiki-patch-heroes" data-railed={railed || undefined}>
        {railed && <HeroRail groups={groups} filter={kindFilter} onFilter={setKindFilter} />}
        <div className="wiki-patch-hero-list">
          {groups.map(({ kind, heroes: held }) => (
            <Fragment key={kind}>
              {(!kindFilter || kindFilter === kind) && <PatchKind as="h3" kind={kind} count={held.length} lined />}
              {held.map((entry) => (
                <HeroNotes
                  key={entry.key}
                  entry={entry}
                  variantId={variantId}
                  showSummary={!sharedSummary}
                  open={openHeroes.has(entry.key)}
                  onToggle={() => toggleHero(entry.key)}
                  onLongChange={(long) => markLong(entry.key, long)}
                  hidden={!shownHere(entry)}
                />
              ))}
            </Fragment>
          ))}
        </div>
      </div>
    </PatchPanel>
  )
}
