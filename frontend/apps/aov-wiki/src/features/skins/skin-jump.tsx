import { useEffect, useRef, useState } from "react"
import { SKIN_RANK_LETTERS, SkinRankPlate, SkinThemeMedal, type SkinRankKey } from "@aov/ui/components/skin-tier-marks"
import { useWikiContext, useWikiText } from "../../context/wiki-context"
import { releaseSectionName } from "../../components/release-names"
import { firstSectionOf, NO_RELEASE, releaseYears, sectionYear } from "../../lib/skin-release"
import { NO_PASS_LEVEL, sectionKeys, type SkinView } from "../../lib/skin-sections"
import "./skin-jump.css"
import { WikiTip } from "../../components/wiki-tip"

type Text = ReturnType<typeof useWikiText>

/** What a section is laid out by: a letter, a rank, a month of release, or the battle pass level that gave its skins. */
export type SectionMode = "letter" | "tier" | "release" | "pass-level"

/** What a section is called: its rank, "no rank", its month, its pass level, or its letter. */
function sectionName(key: string, mode: SectionMode, text: Text, locale: string) {
  if (mode === "release") return releaseSectionName(key, text, locale)
  if (mode === "pass-level")
    return key === NO_PASS_LEVEL ? text("Chưa rõ cấp", "Level unknown") : text(`Cấp ${key}`, `Level ${key}`)
  if (mode === "tier" && key !== "none") {
    const letters = SKIN_RANK_LETTERS[key as SkinRankKey]
    return text(`Bậc ${letters}`, `${letters} tier`)
  }
  if (key === "none") return text("Chưa rõ bậc", "No rank")
  return key === "#" ? text("Khác", "Other") : key
}

/** A month as a page of a wall calendar: the year on its band, the month large; a year alone shows a dash. */
function MonthLeaf({ sectionKey }: { sectionKey: string }) {
  const [year, month] = sectionKey.split("-")
  return (
    <span className="wiki-skin-section-leaf" aria-hidden="true">
      <small>{year}</small>
      <b>{month ? Number(month) : "–"}</b>
    </span>
  )
}

/** Where a section's heading is, for the jump strip and for following the page as it scrolls. */
const headingOf = (key: string) => document.querySelector<HTMLElement>(`[data-skin-section="${CSS.escape(key)}"]`)

/** The pinned toolbar's foot when it is pinned (the phone's filter bar), so a heading can come to rest just under it. */
function toolbarFoot() {
  const bar = document.querySelector<HTMLElement>(".wiki-skin-toolbar, .wiki-filter-bar")
  if (!bar) return 0
  return (parseFloat(getComputedStyle(bar).top) || 0) + bar.offsetHeight
}

/** Scrolls a section's heading to just under the pinned toolbar; false while it is not drawn yet. */
export function scrollToSection(key: string) {
  const heading = headingOf(key)
  if (!heading) return false
  const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
  window.scrollTo({
    top: window.scrollY + heading.getBoundingClientRect().top - toolbarFoot() - 8,
    behavior: reduce ? "auto" : "smooth",
  })
  return true
}

/**
 * The heading of one section of the list: a rank's plate, a letter in a socket, a month's calendar leaf or the battle
 * pass medal, the section's name and how much it holds, then a rule to the edge.
 */
export function SkinSectionHead({
  id,
  sectionKey,
  mode,
  count,
  unit,
}: {
  id: string
  sectionKey: string
  mode: SectionMode
  count: number
  unit: "skins" | "heroes"
}) {
  const text = useWikiText()
  const { locale } = useWikiContext()
  const name = sectionName(sectionKey, mode, text, locale)
  const amount =
    unit === "heroes"
      ? text(`${count} tướng`, `${count} ${count === 1 ? "hero" : "heroes"}`)
      : text(`${count} trang phục`, `${count} ${count === 1 ? "skin" : "skins"}`)
  const letter = mode === "letter"
  const rank = mode === "tier" && sectionKey !== "none" ? (sectionKey as SkinRankKey) : null
  return (
    <h2 id={id} className="wiki-skin-section-head" data-skin-section={sectionKey}>
      {rank ? (
        <SkinRankPlate rank={rank} size={30} />
      ) : mode === "pass-level" ? (
        <SkinThemeMedal theme="theme-so-su-menh" size={30} />
      ) : mode === "release" && sectionKey !== NO_RELEASE ? (
        <MonthLeaf sectionKey={sectionKey} />
      ) : (
        <span className="wiki-frame-socket wiki-skin-section-socket" aria-hidden={letter || undefined}>
          {letter ? sectionKey : "?"}
        </span>
      )}
      <span className={letter ? "sr-only" : "wiki-skin-section-name"}>{name}</span>
      <span className="wiki-skin-section-count">{amount}</span>
    </h2>
  )
}

/**
 * Follows the page as it scrolls: the section whose heading last went under the pinned toolbar, or the first one
 * before any has.
 */
export function useActiveSection(keys: readonly string[]) {
  const [active, setActive] = useState(keys[0] ?? "")
  const signature = keys.join("|")
  useEffect(() => {
    const list = signature ? signature.split("|") : []
    if (!list.length) return
    let frame = 0
    const read = () => {
      frame = 0
      const foot = toolbarFoot() + 12
      let current = list[0]!
      for (const key of list) {
        const heading = headingOf(key)
        if (!heading) break
        if (heading.getBoundingClientRect().top <= foot) current = key
        else break
      }
      setActive(current)
    }
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(read)
    }
    read()
    window.addEventListener("scroll", schedule, { passive: true })
    window.addEventListener("resize", schedule)
    return () => {
      window.removeEventListener("scroll", schedule)
      window.removeEventListener("resize", schedule)
      if (frame) cancelAnimationFrame(frame)
    }
  }, [signature])
  return active
}

/** The keys of the strip of a view, each with how many items it holds and the section a press lands on. */
function stripKeys(view: SkinView, counts: ReadonlyMap<string, number>) {
  if (view === "release") {
    const sections = [...counts.keys()]
    return [...releaseYears(counts)].map(([year, count]) => ({
      key: year,
      count,
      target: firstSectionOf(year, sections) ?? year,
    }))
  }
  // A rank the list does not hold is left out; a letter stays, dim, so the alphabet keeps its shape.
  const keys = view === "tier" ? sectionKeys(view).filter((key) => counts.has(key)) : sectionKeys(view)
  return keys.map((key) => ({ key, count: counts.get(key) ?? 0, target: key }))
}

/**
 * A strip of every letter (or every rank, or every year of release, with how many skins each holds) under the
 * toolbar, pinned with it: the ones the list holds take the reader to their section, the other letters stay dim, and
 * the section on screen is lit.
 */
export function SkinJumpStrip({
  view,
  counts,
  active,
  onJump,
}: {
  view: SkinView
  /** How many items each section of the list holds. */
  counts: ReadonlyMap<string, number>
  active: string
  onJump: (key: string) => void
}) {
  const text = useWikiText()
  const { locale } = useWikiContext()
  const strip = useRef<HTMLElement>(null)
  const tiers = view === "tier"
  const years = view === "release"
  const counted = tiers || years
  const keys = stripKeys(view, counts)
  const lit = years ? sectionYear(active) : active

  // The lit key stays in sight when the strip is wider than the screen.
  useEffect(() => {
    const bar = strip.current
    const current = bar?.querySelector<HTMLElement>('[aria-current="true"]')
    if (!bar || !current || bar.scrollWidth <= bar.clientWidth) return
    const left = current.offsetLeft - (bar.clientWidth - current.offsetWidth) / 2
    bar.scrollTo({ left, behavior: "smooth" })
  }, [lit])

  return (
    <nav
      ref={strip}
      className="wiki-skin-jump"
      data-view={view}
      aria-label={
        tiers
          ? text("Đi tới bậc", "Go to a tier")
          : years
            ? text("Đi tới năm", "Go to a year")
            : text("Đi tới chữ cái", "Go to a letter")
      }
    >
      {keys.map(({ key, count, target }) => {
        const rank = tiers && key !== "none" ? (key as SkinRankKey) : undefined
        const has = count > 0
        const name = years
          ? key === NO_RELEASE
            ? releaseSectionName(key, text, locale)
            : text(`Năm ${key}`, `${key}`)
          : sectionName(key, tiers ? "tier" : "letter", text, locale)
        return (
          <WikiTip key={key} title={name} line={has ? text(`${count} trang phục`, `${count} skins`) : undefined}>
            <button
              type="button"
              className="wiki-skin-jump-key"
              disabled={!has}
              aria-current={has && key === lit ? "true" : undefined}
              aria-label={name}
              onClick={() => onJump(target)}
            >
              {rank ? (
                <SkinRankPlate rank={rank} size={20} />
              ) : years && key === NO_RELEASE ? (
                text("Chưa rõ", "Unknown")
              ) : key === "none" ? (
                "?"
              ) : (
                key
              )}
              {counted && (
                <span className="wiki-skin-jump-count" aria-hidden="true">
                  {count}
                </span>
              )}
            </button>
          </WikiTip>
        )
      })}
    </nav>
  )
}
