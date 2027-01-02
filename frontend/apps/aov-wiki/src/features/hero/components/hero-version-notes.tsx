import { useCallback, useRef, useState } from "react"
import { Link } from "react-router"
import { useQuery } from "@tanstack/react-query"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { WikiIcon } from "../../../components/wiki-icon"
import { useWikiContext, useWikiText } from "../../../context/wiki-context"
import { changeSetKind, changeSkillLabel, parseChangeSummary } from "../../../lib/wiki-change-format"
import { ChangeDisclosure, ChangeList } from "../../../components/change-list"
import type { HeroDetail } from "../../../lib/hero-api"
import { PatchName } from "../../../components/hero-patch-name"
import { BackToChanges, CHANGE_TONES, usePatchOpener, type HeroVersion } from "./hero-version-changes"
import { ChangeKindMark, ChangeTag } from "../../../components/change-tag"
import { ChangeReason, reasonCovers } from "../../../components/change-reason"
import { patchNotesPath } from "../../../lib/test-build"
import { patchReleasesQuery, testServerQuery } from "../../../lib/updates-api"
import { patchSourceLinks, preferredPatchSource } from "../../../lib/patch-sources"

/**
 * What the version being read changed for the hero, from its published notes: one band marked on its side with the tone
 * of the change, the summary, the changes by ability with a way to each ability, where it was published and the full
 * notes. Other versions are reached from the version picker above. A phone folds the band into one line that opens on
 * a tap, so the abilities stay near.
 */
export function HeroVersionChanges({
  hero,
  version,
  onOpenSkill,
}: {
  hero: HeroDetail
  version: HeroVersion
  onOpenSkill: (skillKey: string) => void
}) {
  const scope = useWikiContext()
  const { locale, href } = scope
  const text = useWikiText()
  const openPatch = usePatchOpener()
  const onTest = !!version.selected?.onTest
  const released = useQuery({ ...patchReleasesQuery(scope), enabled: !onTest })
  const testing = useQuery({ ...testServerQuery(scope), enabled: onTest })
  const releases = onTest ? testing : released
  const compact = usePageLayout() === "compact"
  const panel = useRef<HTMLElement>(null)
  const heading = useRef<HTMLDivElement>(null)
  const [unfolded, setUnfolded] = useState(false)
  const [expanded, setExpanded] = useState(false)
  const [jumped, setJumped] = useState(false)
  const settle = useCallback(() => setJumped(false), [])

  const { selected, previous, notes } = version
  if (!selected || version.pending || !notes.length) return null

  const skills = new Map(hero.content.skills?.skills?.map((skill) => [skill.skillKey, skill]))
  const skillName = (key: string) => skills.get(key)?.name || changeSkillLabel(key, locale)
  const changes = notes.flatMap((row) => row.changes ?? [])
  const summaries = notes.map((row) => parseChangeSummary(row.summary))
  // A hero's change cites the links of its patch and keeps none of its own (ADR-016).
  const shared = releases.data?.find((release) => release.variantId === selected.id)?.sources
  const source = preferredPatchSource(patchSourceLinks(shared), locale)?.url
  const overall = notes.map((row) => changeSetKind(row)).find(Boolean)
  const open = !compact || unfolded
  const title = (
    <>
      {text("Thay đổi ở bản ", "Changes in ")}
      <PatchName patch={selected} />
    </>
  )

  return (
    <section
      ref={panel}
      id="wiki-version-changes"
      className="wiki-version-changes"
      data-tone={overall ? CHANGE_TONES[overall] : undefined}
      aria-label={text("Thay đổi ở bản này", "Changes in this version")}
      tabIndex={-1}
    >
      <div ref={heading} className="wiki-version-changes-head">
        {compact ? (
          <button
            type="button"
            className="wiki-version-changes-toggle"
            aria-expanded={unfolded}
            onClick={() => setUnfolded(!unfolded)}
          >
            <span className="wiki-version-changes-mark">
              <ChangeKindMark kind={overall ?? "UPDATED"} size={28} />
            </span>
            <h2>{title}</h2>
            <ChangeTag kind={overall} />
            <WikiIcon name="chevron" size={16} />
          </button>
        ) : (
          <>
            <span className="wiki-version-changes-mark">
              <ChangeKindMark kind={overall ?? "UPDATED"} size={36} />
            </span>
            <div className="wiki-version-changes-titles">
              <h2>{title}</h2>
              {previous && (
                <p className="wiki-version-compared">
                  {text("So với ", "Compared with ")}
                  <button type="button" onClick={() => openPatch(previous)}>
                    <PatchName patch={previous} />
                  </button>
                </p>
              )}
            </div>
            <span className="wiki-version-changes-kind">
              <ChangeTag kind={overall} />
            </span>
          </>
        )}
      </div>
      {open && (
        <>
          {/* On a phone the head is one line that opens the band, so the comparison waits inside it. */}
          {compact && previous && (
            <p className="wiki-version-compared">
              {text("So với ", "Compared with ")}
              <button type="button" onClick={() => openPatch(previous)}>
                <PatchName patch={previous} />
              </button>
            </p>
          )}
          {summaries.map(
            (summary, index) =>
              summary.text &&
              !reasonCovers(notes[index]?.reason, summary.text) && (
                <p className="wiki-version-summary" lang={notes[index]?.actualLocale ?? undefined} key={index}>
                  {summary.text}
                </p>
              ),
          )}
          {notes.map((row, index) => (
            <ChangeReason reason={row.reason} key={row.id ?? index} />
          ))}
          {changes.length > 0 && (
            <ChangeDisclosure count={changes.length} open={expanded} onToggle={() => setExpanded(!expanded)}>
              <ChangeList
                changes={changes}
                hero={hero}
                overallKind={overall}
                layout="ruled"
                kindMark={(kind) => <ChangeTag kind={kind} />}
                skillLink={(key, skill, heading) =>
                  skill && (
                    <button
                      type="button"
                      className="wiki-change-skill-link"
                      aria-label={`${text("Xem kỹ năng đầy đủ", "See the full ability")}: ${skillName(key)}`}
                      onClick={() => {
                        setJumped(true)
                        onOpenSkill(key)
                      }}
                    >
                      {heading}
                      <WikiIcon name="chevronRight" size={14} />
                    </button>
                  )
                }
              />
            </ChangeDisclosure>
          )}
          <div className="wiki-version-links">
            {source && (
              <a href={source} target="_blank" rel="noopener noreferrer">
                {text("Nguồn công bố", "Publication source")} <WikiIcon name="open" size={14} />
              </a>
            )}
            <Link to={href(patchNotesPath(selected))}>
              {text("Xem ghi chú đầy đủ", "See the full notes")} <WikiIcon name="arrow" size={14} />
            </Link>
          </div>
        </>
      )}
      {jumped && (
        <BackToChanges
          target={heading}
          label={
            <>
              {text("Về thay đổi bản ", "Back to the changes of ")}
              <PatchName patch={selected} />
            </>
          }
          onBack={() => {
            setJumped(false)
            setUnfolded(true)
            setExpanded(true)
            panel.current?.scrollIntoView({ block: "start" })
            panel.current?.focus({ preventScroll: true })
          }}
          onReturned={settle}
        />
      )}
    </section>
  )
}

/**
 * One quiet line under the version picker when the version being read left the hero alone. Never on a version still on
 * the test server: its notes leave changes out, such as the mana of most heroes in S1 2027.
 */
export function HeroVersionUnchanged({ hero, version }: { hero: HeroDetail; version: HeroVersion }) {
  const text = useWikiText()
  const { selected, notes } = version
  if (!selected || selected.onTest || version.pending || notes.length || !version.rows.length) return null
  const name = hero.content.profile?.name ?? hero.code
  return (
    <p className="wiki-hero-scope-note" role="note">
      {text(`Bản này không thay đổi ${name}.`, `This version did not change ${name}.`)}
    </p>
  )
}
