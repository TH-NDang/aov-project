import { useEffect, useMemo, useRef, useState, type ReactNode } from "react"
import { useLocation, useSearchParams } from "react-router"
import { EntityRichText } from "@aov/ui/components/entity-rich-text"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { createEntityIndex } from "@aov/ui/lib/entity-rich-text"
import { useWikiContext, wikiText, useWikiText, type WikiPatch } from "../../../context/wiki-context"
import { FeedbackDialog } from "../../../components/feedback-dialog"
import { useHeroVersion } from "./hero-version-changes"
import { HeroVersionChanges, HeroVersionUnchanged } from "./hero-version-notes"
import { ChangeTag } from "../../../components/change-tag"
import { WikiVersionPicker } from "../../../components/wiki-version-picker"
import { changeSetKind } from "../../../lib/wiki-change-format"
import { changedSubjects } from "../../../lib/published-change-subjects"
import { useChangedTestBuilds } from "../../../lib/wiki-patch-changes"
import { HeroRatings } from "./hero-ratings"
import { HeroStatPanel } from "./hero-stat-panel"
import { useHeroVideos, useVideoParam } from "../../../components/videos/subject-videos"
import { useWikiReferences } from "../../../lib/use-wiki-references"
import type { HeroDetail } from "../../../lib/hero-api"
import "./hero-handbook.css"
import { HeroSkins } from "./hero-skins"
import { HeroHistory } from "./hero-history"
import { HeroBuilds } from "./hero-builds"
import { HeroEvaluation } from "./hero-evaluation"
import { HeroTraitBoard } from "./hero-trait-board"
import { HeroSectionNav } from "./hero-section-nav"
import { HeroJumps } from "./hero-jumps"
import { skillLabel } from "./skill-slot-label"
import { SkillDemos } from "./skill-demos/skill-demo"
import { AbilityPanel } from "./ability-panel"
import { HeroRelated } from "./hero-related"
import { HeroPosts } from "./hero-posts"
import { HeroVideoHub } from "./hero-video-hub"
import { useOutdatedVideos } from "../../../components/videos/use-outdated-videos"
import { WikiIcon } from "../../../components/wiki-icon"
import { SkillVideoShortcut, SkillVideoStrip } from "../../../components/videos/skill-videos"
import { WikiShareButton } from "../../../components/wiki-share-button"
import { MetaCount } from "@aov/ui/components/meta-facts"

function scrollToAbilities() {
  const title = document.getElementById("wiki-kit-title")
  // Instant on purpose: an animated scroll stops partway when the content changes at the same moment.
  title?.scrollIntoView({ block: "start" })
  title?.focus({ preventScroll: true })
}

/** Stays short on a compact layout, above the changes; wider screens have room beside the abilities and show it whole. */
function OverviewSummary({ long, children }: { long: boolean; children: ReactNode }) {
  const { locale } = useWikiContext()
  const [open, setOpen] = useState(false)
  return (
    <>
      <div className="wiki-skill-prose wiki-hero-summary" data-open={open || !long || undefined}>
        {children}
      </div>
      {long && (
        <button type="button" className="wiki-hero-summary-more" aria-expanded={open} onClick={() => setOpen(!open)}>
          {open ? wikiText(locale, "Thu gọn", "Show less") : wikiText(locale, "Xem thêm", "Show more")}
        </button>
      )}
    </>
  )
}

/** What both layouts of the hero page read from: the chosen ability, the version being compared and the videos. */
function useHandbook(hero: HeroDetail) {
  const scope = useWikiContext()
  const { locale } = scope
  const text = useWikiText()
  const [params, setParams] = useSearchParams()
  const skills = [...(hero.content.skills?.skills ?? [])].sort((a, b) => a.displayOrder - b.displayOrder)
  const active = skills.find((skill) => skill.skillKey === params.get("skill")) ?? skills[0]
  const version = useHeroVersion(hero)
  const videos = useHeroVideos(hero.id, version.selected?.id)
  const outdated = useOutdatedVideos(hero.id)
  const videoParam = useVideoParam()
  const selectSkill = (skillKey: string) =>
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev)
        next.set("skill", skillKey)
        return next
      },
      { replace: true, preventScrollReset: true },
    )
  const references = useWikiReferences(scope)
  const settings = references.data
  const index = useMemo(
    () =>
      createEntityIndex(
        (settings?.entities ?? []).map((entity) =>
          entity.kind === "skill" && entity.heroId === hero.id && entity.revisionId === hero.revisionId
            ? { ...entity, matchBracketedName: true }
            : entity,
        ),
        locale,
        settings?.fallbackLocale ?? "vi-VN",
      ),
    [hero.id, hero.revisionId, settings, locale],
  )
  function rich(value: string, options: { marks?: boolean } = {}) {
    if (/^[\d\s+−.,/%-]+$/.test(value)) return value
    return (
      <EntityRichText
        text={value}
        marks={options.marks}
        index={index}
        locale={locale}
        fallbackLocale={settings?.fallbackLocale}
        autoRecognize={settings?.autoRecognize ?? false}
        context="wiki"
      />
    )
  }
  const profile = hero.content.profile
  return {
    scope,
    locale,
    text,
    skills,
    active,
    version,
    videos,
    outdated,
    videoParam,
    selectSkill,
    rich,
    profile,
  }
}

export type Handbook = ReturnType<typeof useHandbook>

/**
 * How the hero reads as a whole, below the abilities: the game's advice, the main stats at a level the reader sets, then
 * the lore. A phone has no room for the ratings beside the name, so they open this section there.
 */
function OverviewSection({ hero, handbook }: { hero: HeroDetail; handbook: Handbook }) {
  const { text, rich, profile, videos, videoParam } = handbook
  const compact = usePageLayout() === "compact"
  const ratings = compact && hero.content.overviewRatings
  const loreVideos = videos.loreCount > 0 && videos.loreCount < videos.general.length
  return (
    <section className="wiki-hero-overview" aria-labelledby="wiki-hero-overview">
      <header className="wiki-hero-section-head">
        <h2 id="wiki-hero-overview" tabIndex={-1}>
          {text("Tổng quan", "Overview")}
        </h2>
        <FeedbackDialog
          place="head"
          target={[profile?.name ?? hero.code, text("Tổng quan", "Overview")]}
          identity={hero.code}
          revision={hero.revisionId}
          fields={[
            { label: text("Giới thiệu", "Summary"), value: profile?.summary ?? "" },
            { label: text("Tên tướng", "Hero name"), value: profile?.name ?? "" },
            { label: text("Cốt truyện", "Lore"), value: profile?.lore ?? "" },
          ]}
        />
      </header>
      {/* The game writes this line as advice on playing the hero, so it reads as a tip rather than a description. */}
      {profile?.summary && (
        <div className="wiki-hero-tip">
          <WikiIcon name="bulb" size={18} />
          <span className="sr-only">{text("Mẹo chơi", "Play tip")}</span>
          <OverviewSummary long={compact && profile.summary.length > 140}>{rich(profile.summary)}</OverviewSummary>
        </div>
      )}
      {ratings && <HeroRatings ratings={ratings} />}
      <HeroStatPanel hero={hero}>
        {/* When every video is about the lore, the Videos section is already this list. */}
        {loreVideos && (
          <button
            type="button"
            className="wiki-stat-open"
            onClick={() => {
              if (videos.firstLore) videoParam.open(videos.firstLore, "LORE")
              else document.getElementById("hero-videos")?.scrollIntoView({ block: "start" })
            }}
          >
            <WikiIcon name="play" size={16} />
            {text("Video cốt truyện", "Lore videos")}
            <MetaCount value={videos.loreCount} />
          </button>
        )}
      </HeroStatPanel>
      {profile?.lore && (
        <details id="wiki-hero-lore" tabIndex={-1}>
          <summary>{text("Cốt truyện", "Lore")}</summary>
          <div className="wiki-skill-prose">{rich(profile.lore)}</div>
        </details>
      )}
    </section>
  )
}

/** Going from a change to its ability, on either layout. */
function useAbilityJump({ active, version, selectSkill }: Handbook) {
  // Waits for the chosen skill to render, so the position is measured against the final layout.
  const jumpPending = useRef(false)
  const activeKey = active?.skillKey
  useEffect(() => {
    if (!jumpPending.current) return
    jumpPending.current = false
    scrollToAbilities()
  }, [activeKey])
  const { hash } = useLocation()
  // The changes above the abilities load separately, so a link to the abilities waits for the layout to settle.
  useEffect(() => {
    if (hash === "#wiki-kit-title" && !version.pending)
      document.getElementById("wiki-kit-title")?.scrollIntoView({ block: "start" })
  }, [hash, version.pending])
  return (skillKey: string) => {
    if (skillKey === activeKey) return scrollToAbilities()
    jumpPending.current = true
    selectSkill(skillKey)
  }
}

/**
 * Wide screens open on the artwork, with only the name, the role and the ratings at its foot, so the picture is seen
 * whole; everything longer to read starts below it. Compact screens have only the artwork here.
 */
export function HeroStage({ art, identity, children }: { art: ReactNode; identity: ReactNode; children: ReactNode }) {
  if (usePageLayout() === "compact")
    return (
      <>
        {art}
        {children}
      </>
    )
  return (
    <div className="wiki-hero-stage">
      {art}
      <div className="wiki-hero-stage-info">
        {identity}
        {children}
      </div>
    </div>
  )
}

type HandbookLayoutProps = {
  hero: HeroDetail
  skinOwner?: string
  holderId?: string
  handbook: Handbook
  art: ReactNode
  identity: ReactNode
  /** A line about the version being read, such as abilities recorded at a later version. */
  note: ReactNode
  /** The hero's picture and name that open the hero list, kept at the top of the side column. */
  switcher: ReactNode
}

/**
 * The abilities as a row of cards, the chosen one written out below at full width. A reader who wants the whole kit
 * turns the row into every ability written out one under another.
 */
function AbilitiesSection({ hero, handbook }: { hero: HeroDetail; handbook: Handbook }) {
  const [whole, setWhole] = useState(false)
  return (
    <section className="wiki-skillbook" aria-labelledby="wiki-kit-title">
      <header className="wiki-hero-section-head">
        <h2 id="wiki-kit-title" tabIndex={-1}>
          {handbook.text("Bộ kỹ năng", "Abilities")}
        </h2>
        <SkillVideoShortcut videos={handbook.videos.skills} />
        {handbook.skills.length > 1 && (
          <button
            type="button"
            className="wiki-hero-section-more"
            aria-pressed={whole}
            onClick={() => setWhole(!whole)}
          >
            {whole ? handbook.text("Từng chiêu", "One at a time") : handbook.text("Đọc cả bộ", "Read them all")}
            <WikiIcon name="chevron" size={14} />
          </button>
        )}
      </header>
      <AbilityPanel hero={hero} handbook={handbook} whole={whole} />
      <SkillDemos
        hero={hero}
        skills={handbook.skills}
        activeKey={handbook.active?.skillKey}
        labelOf={(skill) => skillLabel(skill, handbook.locale)}
      />
      <SkillVideoStrip
        videos={handbook.videos.skills}
        patchName={handbook.videos.patchName}
        outdated={handbook.outdated.wiki}
      />
    </section>
  )
}

function HandbookParts({
  hero,
  skinOwner,
  holderId,
  handbook,
  onOpenSkill,
}: {
  hero: HeroDetail
  skinOwner?: string
  holderId?: string
  handbook: Handbook
  onOpenSkill: (skillKey: string) => void
}) {
  return (
    <>
      <AbilitiesSection hero={hero} handbook={handbook} />
      <HeroTraitBoard hero={hero} onOpenSkill={onOpenSkill} />
      <OverviewSection hero={hero} handbook={handbook} />
      <HeroEvaluation hero={hero} />
      <HeroBuilds heroCode={hero.code} />
      <HeroSkins key={hero.id} hero={hero} owner={skinOwner} />
      <HeroHistory hero={hero} version={handbook.version} />
      <HeroVideoHub
        heroId={hero.id}
        holderId={holderId}
        heroName={hero.content.profile?.name ?? hero.code}
        handbook={handbook}
      />
      <HeroPosts heroId={hero.id} />
      <HeroRelated hero={hero} />
    </>
  )
}

/**
 * The version being read and the way to others: the picker lists every version that changed the hero, each with the
 * update's name and what it did (Buff, Nerf…); under it, a line when the version being read left the hero alone, and
 * any note about that version. Its changes follow below the picker.
 */
function VersionScope({ hero, handbook, note }: Pick<HandbookLayoutProps, "hero" | "handbook" | "note">) {
  const { version } = handbook
  const changed = new Set(version.rows.flatMap((row) => (row.patchVariantId ? [row.patchVariantId] : [])))
  // What a patch on the test server changes is in its notes, not in the hero's history; the menu offers only those
  // that change this hero.
  const tests = useChangedTestBuilds("HERO", hero.id)
  const kindOf = (patch: WikiPatch) => {
    if (patch.onTest && patch.id !== version.selected?.id)
      return changedSubjects(tests.find((test) => test.variant.id === patch.id)?.rows ?? []).get(hero.id)?.kind
    const rows = patch.onTest ? version.notes : version.rows.filter((row) => row.patchVariantId === patch.id)
    return rows.map((row) => changeSetKind(row)).find(Boolean)
  }
  return (
    <div className="wiki-hero-scope">
      <WikiVersionPicker
        changedVariants={changed}
        testBuilds={tests.map((test) => test.variant)}
        className="wiki-hero-version-picker"
        optionDetail={(patch) => <ChangeTag kind={kindOf(patch)} />}
      />
      <HeroVersionUnchanged hero={hero} version={version} />
      {note}
    </div>
  )
}

function HandbookWide({ hero, skinOwner, holderId, handbook, art, identity, note, switcher }: HandbookLayoutProps) {
  const openSkill = useAbilityJump(handbook)
  return (
    <>
      <HeroStage art={art} identity={identity}>
        {hero.content.overviewRatings && <HeroRatings ratings={hero.content.overviewRatings} />}
      </HeroStage>
      <VersionScope hero={hero} handbook={handbook} note={note} />
      <div className="wiki-handbook">
        <div className="wiki-handbook-main">
          <HeroVersionChanges hero={hero} version={handbook.version} onOpenSkill={openSkill} />
          <HandbookParts
            hero={hero}
            skinOwner={skinOwner}
            holderId={holderId}
            handbook={handbook}
            onOpenSkill={openSkill}
          />
        </div>
        {/* The side column leads with the hero and the way to another, then sharing the page, beside its contents. */}
        <HeroSectionNav
          lead={
            <>
              {switcher}
              <WikiShareButton className="wiki-share-pill wiki-hero-nav-share" />
            </>
          }
        />
      </div>
    </>
  )
}

/**
 * Compact screens: a single column in reading order. Under the artwork a row of chips jumps to the page's main parts.
 * The changes of the version being read come first as one line that opens on a tap, so the abilities follow without a
 * long list between them.
 */
function HandbookCompact({ hero, skinOwner, holderId, handbook, art, note }: HandbookLayoutProps) {
  const openSkill = useAbilityJump(handbook)
  return (
    <>
      {art}
      <HeroJumps />
      <VersionScope hero={hero} handbook={handbook} note={note} />
      <div className="wiki-handbook wiki-handbook-compact">
        <HeroVersionChanges hero={hero} version={handbook.version} onOpenSkill={openSkill} />
        <HandbookParts
          hero={hero}
          skinOwner={skinOwner}
          holderId={holderId}
          handbook={handbook}
          onOpenSkill={openSkill}
        />
        <HeroSectionNav />
      </div>
    </>
  )
}

export function HeroHandbook({
  hero,
  skinOwner,
  holderId,
  art,
  identity,
  note,
  switcher,
}: {
  hero: HeroDetail
  /** The code of the hero that holds this form, whose shared skins the form shows too (ADR-024). */
  skinOwner?: string
  /** The id of the hero that holds this form, whose videos (naming no form) the form shows too. */
  holderId?: string
  art: ReactNode
  identity: ReactNode
  note: ReactNode
  switcher: ReactNode
}) {
  const handbook = useHandbook(hero)
  const props = { hero, skinOwner, holderId, handbook, art, identity, note, switcher }
  return usePageLayout() === "compact" ? <HandbookCompact {...props} /> : <HandbookWide {...props} />
}
