import { useEffect, useMemo, useRef, useState, type ReactNode } from "react"
import { Link, useLocation, useSearchParams } from "react-router"
import { useQuery } from "@tanstack/react-query"
import { EntityRichText } from "@aov/ui/components/entity-rich-text"
import { gameplayIcons } from "@aov/ui/components/gameplay-icons"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { createEntityIndex } from "@aov/ui/lib/entity-rich-text"
import { useWikiContext, wikiText, useWikiText } from "../../../context/wiki-context"
import { FeedbackDialog } from "../../../components/feedback-dialog"
import { useHeroVersion } from "./hero-version-changes"
import { HeroVersionChanges, HeroVersionUnchanged } from "./hero-version-notes"
import { ChangeTag } from "../../../components/change-tag"
import { WikiVersionPicker } from "../../../components/wiki-version-picker"
import { changeSetKind } from "../../../lib/wiki-change-format"
import { statGrowthText, statText } from "../model/hero-stat-text"
import { heroStatTerm } from "@aov/ui/lib/hero-stat-terms"
import { HeroRatings } from "./hero-ratings"
import { useHeroVideos, useVideoParam, VideoGallery } from "../../../components/videos/subject-videos"
import { useWikiReferences } from "../../../lib/use-wiki-references"
import { heroStatRulesQuery, type HeroDetail } from "../../../lib/hero-api"
import "./hero-handbook.css"
import { HeroSkins } from "./hero-skins"
import { HeroHistory } from "./hero-history"
import { HeroBuilds } from "./hero-builds"
import { HeroEvaluation } from "./hero-evaluation"
import { HeroSectionNav } from "./hero-section-nav"
import { AbilityPanel } from "./ability-panel"
import { HeroRelated } from "./hero-related"
import { HeroOfficialVideos } from "../../../components/official-videos/hero-official-videos"
import { WikiIcon } from "../../../components/wiki-icon"
import { SkillVideoShortcut, SkillVideoStrip } from "../../../components/videos/skill-videos"

const baseStats = [
  ["HP", "Máu", "HP", gameplayIcons.heart],
  ["ATTACK_DAMAGE", "Công vật lý", "Attack Damage", gameplayIcons.sword],
  ["ABILITY_POWER", "Công phép", "Ability Power", gameplayIcons.orb],
  ["ARMOR", "Giáp", "Armor", gameplayIcons.shield],
  ["MAGIC_DEFENSE", "Giáp phép", "Magic Defense", gameplayIcons.runeShield],
  ["MOVEMENT_SPEED", "Tốc chạy", "Movement Speed", gameplayIcons.boot],
] as const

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
  // A stat the hero has no value of its own for shows the value every hero shares, whatever the patch.
  const statRules = useQuery(heroStatRulesQuery())
  const facts = baseStats.flatMap(([key, vi, en, Icon]) => {
    const roles = profile?.roles ?? []
    if (key === "ATTACK_DAMAGE" && roles.includes("MAGE") && !roles.includes("MARKSMAN")) return []
    if (key === "ABILITY_POWER" && !roles.includes("MAGE") && roles.includes("MARKSMAN")) return []
    const own = hero.content.combatStats?.values?.find((value) => value.statKey === key)
    const shared = statRules.data?.find((rule) => rule.statKey === key)
    const stat = own?.baseValue != null ? own : shared?.baseValue != null ? shared : undefined
    if (!stat) return []
    // A damage stat at nothing says nothing about the hero, so the hero with no ability power shows none.
    if ((key === "ATTACK_DAMAGE" || key === "ABILITY_POWER") && Number(stat.baseValue) === 0) return []
    const term = heroStatTerm(key)
    return [
      {
        label: text(vi, en),
        Icon,
        value: statText(stat),
        growth: statGrowthText(own?.growthPerLevel ?? shared?.growthPerLevel, text("cấp", "level")),
        term: term && scope.href(`/terms/${encodeURIComponent(term)}`),
      },
    ]
  })
  return {
    scope,
    locale,
    text,
    skills,
    active,
    version,
    videos,
    videoParam,
    selectSkill,
    rich,
    profile,
    facts,
  }
}

export type Handbook = ReturnType<typeof useHandbook>

/** Who the hero is. */
function OverviewPanel({ hero, handbook }: { hero: HeroDetail; handbook: Handbook }) {
  const { text, rich, profile, facts, videos, videoParam } = handbook
  return (
    <>
      <div className="wiki-edit-heading wiki-hero-overview-heading" id="wiki-hero-overview" tabIndex={-1}>
        <h2>{text("Tổng quan", "Overview")}</h2>
        <FeedbackDialog
          target={`${profile?.name ?? hero.code} · ${text("Tổng quan", "Overview")}`}
          identity={hero.code}
          revision={hero.revisionId}
          fields={[
            { label: text("Giới thiệu", "Summary"), value: profile?.summary ?? "" },
            { label: text("Tên tướng", "Hero name"), value: profile?.name ?? "" },
            { label: text("Cốt truyện", "Lore"), value: profile?.lore ?? "" },
          ]}
        />
      </div>
      {/* The game writes this line as advice on playing the hero, so it reads as a tip rather than a description. */}
      {profile?.summary && (
        <div className="wiki-hero-tip">
          <span className="wiki-hero-tip-label">
            <WikiIcon name="bulb" size={16} />
            {text("Mẹo chơi", "Play tip")}
          </span>
          <OverviewSummary long={profile.summary.length > 140}>{rich(profile.summary)}</OverviewSummary>
        </div>
      )}
      {hero.content.overviewRatings && <HeroRatings ratings={hero.content.overviewRatings} />}
      {!!facts.length && (
        <dl className="wiki-facts" id="wiki-hero-stats" tabIndex={-1}>
          {facts.map((fact) => (
            <div key={fact.label}>
              <dt>
                <fact.Icon size={18} className="wiki-fact-icon" />
                {fact.term ? <Link to={fact.term}>{fact.label}</Link> : fact.label}
              </dt>
              <dd>
                {fact.value}
                {fact.growth && <small className="wiki-fact-growth">{fact.growth}</small>}
              </dd>
            </div>
          ))}
        </dl>
      )}
      {profile?.lore && (
        <details id="wiki-hero-lore" tabIndex={-1}>
          <summary>{text("Cốt truyện", "Lore")}</summary>
          <div className="wiki-skill-prose">{rich(profile.lore)}</div>
        </details>
      )}
      {/* When every video is about the lore, the Videos button beside the hero's role is already this list. */}
      {videos.loreCount > 0 && videos.loreCount < videos.general.length && (
        <button
          type="button"
          className="wiki-handbook-action"
          onClick={() => {
            if (videos.firstLore) videoParam.open(videos.firstLore, "LORE")
            else document.getElementById("hero-videos")?.scrollIntoView({ block: "start" })
          }}
        >
          <WikiIcon name="play" size={18} />
          {text("Video cốt truyện", "Lore videos")} · {videos.loreCount} <WikiIcon name="arrow" size={16} />
        </button>
      )}
    </>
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

function HeroVideos({ handbook }: { handbook: Handbook }) {
  const { text, videos } = handbook
  return (
    <VideoGallery
      id="hero-videos"
      videos={videos.general}
      heading={text("Video", "Videos")}
      patchName={videos.patchName}
    />
  )
}

/**
 * Wide screens open with who the hero is on the left, written straight on the page, and the artwork filling the right.
 * Compact screens have only the artwork here.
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
  handbook: Handbook
  art: ReactNode
  identity: ReactNode
  /** A line about the version being read, such as abilities recorded at a later version. */
  note: ReactNode
  /** The hero's picture and name that open the hero list, kept at the top of the side column. */
  switcher: ReactNode
}

/** The abilities as a row of cards, the chosen one written out below at full width. */
function AbilitiesSection({ hero, handbook }: { hero: HeroDetail; handbook: Handbook }) {
  return (
    <section className="wiki-skillbook" aria-labelledby="wiki-kit-title">
      <header className="wiki-hero-section-head">
        <h2 id="wiki-kit-title" tabIndex={-1}>
          {handbook.text("Bộ kỹ năng", "Abilities")}
        </h2>
        <SkillVideoShortcut videos={handbook.videos.skills} />
      </header>
      <AbilityPanel hero={hero} handbook={handbook} />
      <SkillVideoStrip videos={handbook.videos.skills} patchName={handbook.videos.patchName} />
    </section>
  )
}

function HandbookParts({
  hero,
  skinOwner,
  handbook,
  onOpenSkill,
}: {
  hero: HeroDetail
  skinOwner?: string
  handbook: Handbook
  onOpenSkill: (skillKey: string) => void
}) {
  return (
    <>
      <AbilitiesSection hero={hero} handbook={handbook} />
      <HeroEvaluation hero={hero} onOpenSkill={onOpenSkill} />
      <HeroBuilds heroCode={hero.code} />
      <HeroSkins key={hero.id} hero={hero} owner={skinOwner} />
      <HeroHistory hero={hero} version={handbook.version} />
      <HeroVideos handbook={handbook} />
      <HeroOfficialVideos heroId={hero.id} heroName={hero.content.profile?.name ?? hero.code} />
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
  const kindOf = (patchId: string) =>
    version.rows
      .filter((row) => row.patchVariantId === patchId)
      .map((row) => changeSetKind(row))
      .find(Boolean)
  return (
    <div className="wiki-hero-scope">
      <WikiVersionPicker
        changedVariants={changed}
        className="wiki-hero-version-picker"
        optionDetail={(patch) => <ChangeTag kind={kindOf(patch.id)} />}
      />
      <HeroVersionUnchanged hero={hero} version={version} />
      {note}
    </div>
  )
}

function HandbookWide({ hero, skinOwner, handbook, art, identity, note, switcher }: HandbookLayoutProps) {
  const openSkill = useAbilityJump(handbook)
  return (
    <>
      <HeroStage art={art} identity={identity}>
        <div className="wiki-handbook-profile">
          <OverviewPanel hero={hero} handbook={handbook} />
        </div>
      </HeroStage>
      <VersionScope hero={hero} handbook={handbook} note={note} />
      <div className="wiki-handbook">
        <div className="wiki-handbook-main">
          <HeroVersionChanges hero={hero} version={handbook.version} onOpenSkill={openSkill} />
          <HandbookParts hero={hero} skinOwner={skinOwner} handbook={handbook} onOpenSkill={openSkill} />
        </div>
        <HeroSectionNav lead={switcher} />
      </div>
    </>
  )
}

/**
 * Compact screens: a single column in reading order. The changes of the version being read come first as one line that
 * opens on a tap, so who the hero is and the abilities follow without a long list between them.
 */
function HandbookCompact({ hero, skinOwner, handbook, art, note }: HandbookLayoutProps) {
  const openSkill = useAbilityJump(handbook)
  return (
    <>
      {art}
      <VersionScope hero={hero} handbook={handbook} note={note} />
      <div className="wiki-handbook wiki-handbook-compact">
        <HeroVersionChanges hero={hero} version={handbook.version} onOpenSkill={openSkill} />
        <div className="wiki-handbook-profile">
          <OverviewPanel hero={hero} handbook={handbook} />
        </div>
        <HandbookParts hero={hero} skinOwner={skinOwner} handbook={handbook} onOpenSkill={openSkill} />
        <HeroSectionNav />
      </div>
    </>
  )
}

export function HeroHandbook({
  hero,
  skinOwner,
  art,
  identity,
  note,
  switcher,
}: {
  hero: HeroDetail
  /** The code of the hero that holds this form, whose shared skins the form shows too (ADR-024). */
  skinOwner?: string
  art: ReactNode
  identity: ReactNode
  note: ReactNode
  switcher: ReactNode
}) {
  const handbook = useHandbook(hero)
  const props = { hero, skinOwner, handbook, art, identity, note, switcher }
  return usePageLayout() === "compact" ? <HandbookCompact {...props} /> : <HandbookWide {...props} />
}
