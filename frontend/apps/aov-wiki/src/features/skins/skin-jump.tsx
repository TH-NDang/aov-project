import { useEffect, useRef, useState } from "react"
import { SKIN_RANK_LETTERS, SkinRankPlate, type SkinRankKey } from "@aov/ui/components/skin-tier-marks"
import { useWikiText } from "../../context/wiki-context"
import { sectionKeys, type SkinView } from "../../lib/skin-sections"
import "./skin-jump.css"

type Text = ReturnType<typeof useWikiText>

/** What a section is called: its rank, "no rank", or its letter. */
function sectionName(key: string, rank: SkinRankKey | null | undefined, text: Text) {
  if (rank) return text(`Bậc ${SKIN_RANK_LETTERS[rank]}`, `${SKIN_RANK_LETTERS[rank]} tier`)
  if (key === "none") return text("Chưa rõ bậc", "No rank")
  return key === "#" ? text("Khác", "Other") : key
}

/** Where a section's heading is, for the jump strip and for following the page as it scrolls. */
const headingOf = (key: string) => document.querySelector<HTMLElement>(`[data-skin-section="${CSS.escape(key)}"]`)

/** The pinned toolbar's foot when it is pinned, so a heading can come to rest just under it. */
function toolbarFoot() {
  const bar = document.querySelector<HTMLElement>(".wiki-skin-toolbar")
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
 * The heading of one section of the list: a rank's plate or a letter in a socket, the section's name and how much it
 * holds, then a rule to the edge.
 */
export function SkinSectionHead({
  id,
  sectionKey,
  rank,
  count,
  unit,
}: {
  id: string
  sectionKey: string
  rank?: SkinRankKey | null
  count: number
  unit: "skins" | "heroes"
}) {
  const text = useWikiText()
  const name = sectionName(sectionKey, rank, text)
  const amount =
    unit === "heroes"
      ? text(`${count} tướng`, `${count} ${count === 1 ? "hero" : "heroes"}`)
      : text(`${count} trang phục`, `${count} ${count === 1 ? "skin" : "skins"}`)
  const letter = rank === undefined
  return (
    <h2 id={id} className="wiki-skin-section-head" data-skin-section={sectionKey}>
      {rank ? (
        <SkinRankPlate rank={rank} size={30} />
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

/**
 * A strip of every letter (or every rank, with how many skins it holds) under the toolbar, pinned with it: the ones
 * the list holds take the reader to their section, the other letters stay dim, and the section on screen is lit.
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
  const strip = useRef<HTMLElement>(null)
  const tiers = view === "tier"
  // A rank the list does not hold is left out; a letter stays, dim, so the alphabet keeps its shape.
  const keys = tiers ? sectionKeys(view).filter((key) => counts.has(key)) : sectionKeys(view)

  // The lit key stays in sight when the strip is wider than the screen.
  useEffect(() => {
    const bar = strip.current
    const lit = bar?.querySelector<HTMLElement>('[aria-current="true"]')
    if (!bar || !lit || bar.scrollWidth <= bar.clientWidth) return
    const left = lit.offsetLeft - (bar.clientWidth - lit.offsetWidth) / 2
    bar.scrollTo({ left, behavior: "smooth" })
  }, [active])

  return (
    <nav
      ref={strip}
      className="wiki-skin-jump"
      data-view={view}
      aria-label={tiers ? text("Đi tới bậc", "Go to a tier") : text("Đi tới chữ cái", "Go to a letter")}
    >
      {keys.map((key) => {
        const rank = tiers && key !== "none" ? (key as SkinRankKey) : undefined
        const count = counts.get(key) ?? 0
        const has = count > 0
        const name = sectionName(key, tiers ? (rank ?? null) : undefined, text)
        return (
          <button
            key={key}
            type="button"
            className="wiki-skin-jump-key"
            disabled={!has}
            aria-current={has && key === active ? "true" : undefined}
            aria-label={name}
            title={has ? `${name} · ${count}` : name}
            onClick={() => onJump(key)}
          >
            {rank ? <SkinRankPlate rank={rank} size={20} /> : key === "none" ? "?" : key}
            {tiers && (
              <span className="wiki-skin-jump-count" aria-hidden="true">
                {count}
              </span>
            )}
          </button>
        )
      })}
    </nav>
  )
}
