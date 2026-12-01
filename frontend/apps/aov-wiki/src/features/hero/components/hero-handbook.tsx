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
import {
  localizedFormName,
  localizedRankLabel,
  localizedSkillCost,
  localizedStateName,
} from "../model/hero-skill-labels"
import { statGrowthText, statText } from "../model/hero-stat-text"
import { heroStatTerm } from "@aov/ui/lib/hero-stat-terms"
import { HeroRatings } from "./hero-ratings"
import { useHeroVideos, useVideoParam, VideoGallery } from "../../../components/videos/subject-videos"
import { SkillIcon } from "../../../components/hero-skill-icon"
import { useWikiReferences } from "../../../lib/use-wiki-references"
import { heroStatRulesQuery, type HeroDetail, type PublicSkill } from "../../../lib/hero-api"
import "./hero-handbook.css"
import { HeroSkins } from "./hero-skins"
import { HeroBuilds } from "./hero-builds"
import { HeroEvaluation } from "./hero-evaluation"
import { SkillTraitTags } from "./skill-trait-tags"
import { useHeroTraits } from "./use-hero-traits"
import { SkillSettingsPanel } from "./skill-settings-panel"
import { useSkillSettings } from "../../../lib/use-skill-settings"
import {
  columnRank,
  cooldownReading,
  rankCount,
  rankKind,
  reducedCooldown,
  settledRank,
  isSettled,
} from "../../../lib/skill-settings"
import { HeroSectionNav } from "./hero-section-nav"
import { HeroRelated } from "./hero-related"
import { skillLabel } from "./skill-slot-label"
import { WikiIcon } from "../../../components/wiki-icon"
import { WikiTip } from "../../../components/wiki-tip"
import { SkillVideoShortcut, SkillVideoStrip } from "../../../components/videos/skill-videos"
import { SkillSummary, hasSkillSummary } from "./skill-summary"
import { SkillFormSwitch, SkillStateToggle, SkillVariantDots } from "@aov/ui/components/skill-kit"
import {
  groupSkillKit,
  isCooldownLabel,
  skillCooldownRange,
  skillCooldownRanks,
  skillFormName,
} from "@aov/ui/lib/skill-kit"
import { skillSlot } from "@aov/ui/lib/skill-rank-values"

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
  const source = active?.effects?.find((effect) => effect.effectType === "SOURCE_SNAPSHOT")?.metadata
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
  function rich(value: string) {
    if (/^[\d\s+−.,/%-]+$/.test(value)) return value
    return (
      <EntityRichText
        text={value}
        index={index}
        locale={locale}
        fallbackLocale={settings?.fallbackLocale}
        autoRecognize={settings?.autoRecognize ?? false}
        context="wiki"
      />
    )
  }
  const table = source?.levelTable
  const columns = Array.isArray(table?.column_labels) ? table.column_labels : []
  const tableLabel = columns.some((label) => /^(?:Lv\.?|Cấp)\s*\d+$/i.test(label))
    ? text("Thông số theo cấp chiêu", "Stats by ability level")
    : text("Thông số kỹ năng", "Ability stats")
  const rows = Array.isArray(table?.rows)
    ? table.rows.filter((row) => row?.label && Array.isArray(row.display_values) && row.display_values.length)
    : []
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
    source,
    version,
    videos,
    videoParam,
    selectSkill,
    rich,
    columns,
    tableLabel,
    rows,
    profile,
    facts,
  }
}

type Handbook = ReturnType<typeof useHandbook>

/** A skill's one cooldown as its source lists it, for a skill without a cooldown at each rank. */
function listedCooldown(skill: PublicSkill): number | null {
  const value = skill.effects?.find((effect) => effect.effectType === "SOURCE_SNAPSHOT")?.metadata?.cooldown?.value
  return value != null && value !== "" && Number.isFinite(Number(value)) ? Number(value) : null
}

/**
 * What the kit gives the reader to set: the most ranks of its normal skills and of its ultimate, and whether one of
 * them has a cooldown. The passive takes no points and is left out.
 */
function kitSettings(skills: readonly PublicSkill[]) {
  let normalRanks = 0
  let ultimateRanks = 0
  let cooldown = false
  for (const skill of skills) {
    const kind = rankKind(skill.kind, skillSlot(skill))
    if (!kind) continue
    const labels = skill.effects?.find((effect) => effect.effectType === "SOURCE_SNAPSHOT")?.metadata?.levelTable
      ?.column_labels
    const ranks = rankCount(Array.isArray(labels) ? labels : [])
    if (kind === "ultimate") ultimateRanks = Math.max(ultimateRanks, ranks)
    else normalRanks = Math.max(normalRanks, ranks)
    const one = listedCooldown(skill)
    cooldown ||= (skillCooldownRanks(skill) ?? (one == null ? [] : [one])).some((value) => value > 0)
  }
  return { normalRanks, ultimateRanks, cooldown }
}

/** The ability picker and the chosen ability. */
function AbilityPanel({ hero, handbook }: { hero: HeroDetail; handbook: Handbook }) {
  const { locale, text, skills, active, source, version } = handbook
  const { selectSkill, rich, columns, tableLabel, rows, profile } = handbook
  // The forms of a slot share one entry in the kit and switch in place, as in the game.
  const groups = groupSkillKit(skills)
  const group = groups.find((entry) => entry.skills.some((skill) => skill.skillKey === active?.skillKey))
  // A state only swaps the picture; it starts from the normal one whenever another skill is shown.
  const [chosenState, setChosenState] = useState<{ skillKey: string; index: number | null }>({
    skillKey: "",
    index: null,
  })
  const state = chosenState.skillKey === active?.skillKey ? chosenState.index : null
  const stateIcons = active?.stateIcons ?? []
  const cooldownRange = active ? skillCooldownRange(active) : null
  const traits = useHeroTraits(hero)
  // The reader's ranks and cooldown reduction, one setting for the whole kit; with none set it reads as the game
  // lists it.
  const [settings, setSettings] = useSkillSettings()
  const kit = kitSettings(skills)
  const kind = active ? rankKind(active.kind, skillSlot(active)) : null
  const cooldownRanks = active ? skillCooldownRanks(active) : null
  const oneCooldown = active ? listedCooldown(active) : null
  const hasCooldown = kind != null && (cooldownRanks ?? (oneCooldown == null ? [] : [oneCooldown])).some((v) => v > 0)
  const chosenRank = settledRank(settings, rankCount(columns), kind)
  const reduction = kind == null ? 0 : settings.reduction
  const settledCooldown =
    kind != null && hasCooldown && isSettled(settings)
      ? cooldownReading(cooldownRanks, oneCooldown, settings, kind)
      : null
  // On a narrow screen the table scrolls sideways; the chosen rank's column is brought into it, the page stays put.
  const rankTable = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const box = rankTable.current
    const cell = box?.querySelector<HTMLElement>("thead [data-chosen]")
    if (box && cell) box.scrollLeft = cell.offsetLeft - (box.clientWidth - cell.offsetWidth) / 2
  }, [chosenRank, active?.skillKey])
  const formName = (skill: PublicSkill) =>
    localizedFormName(
      skillFormName(skill, (n) => text(`Biến thể ${n}`, `Form ${n}`)),
      locale,
    )
  if (!active)
    return (
      <p>
        {text("Chưa có kỹ năng được công bố tại phiên bản này.", "No abilities have been published for this version.")}
      </p>
    )
  return (
    <>
      <div className="wiki-skill-options" role="group" aria-labelledby="wiki-kit-title">
        {groups.map((entry) => {
          const chosen = entry.skills.some((skill) => skill.skillKey === active.skillKey)
          const skill = chosen ? active : entry.skills[0]!
          const changed = entry.skills.some((member) => version.changedSkills.has(member.skillKey))
          const forms = entry.skills.length > 1 ? ` · ${entry.skills.length} ${text("dạng", "forms")}` : ""
          return (
            <button
              type="button"
              key={entry.key}
              aria-label={`${skillLabel(skill, locale)} · ${skill.name || ""}${forms}${changed ? ` · ${text("có thay đổi", "changed")}` : ""}`}
              aria-pressed={chosen}
              onClick={() => selectSkill(skill.skillKey)}
            >
              <SkillIcon hero={hero} skill={skill} locale={locale} className="wiki-skill-option-icon" />
              <span>
                <small>{skillLabel(skill, locale)}</small>
                <strong>{skill.name || text("Chưa rõ tên", "Unnamed ability")}</strong>
                <SkillVariantDots count={entry.skills.length} active={entry.skills.indexOf(skill)} />
              </span>
              {changed && (
                <WikiTip title={text("Đổi ở bản đang xem", "Changed in this version")}>
                  <i className="wiki-skill-changed" aria-hidden="true" />
                </WikiTip>
              )}
            </button>
          )
        })}
      </div>
      <SkillSettingsPanel {...kit} reading={kind} settings={settings} onChange={setSettings} />
      <article className="wiki-skill-read" aria-label={active.name ?? skillLabel(active, locale)}>
        <header className="wiki-edit-heading">
          <div className="wiki-skill-title">
            <span className="wiki-skill-title-icon">
              <SkillIcon
                hero={hero}
                skill={active}
                locale={locale}
                stateAssetId={state === null ? null : stateIcons[state]?.assetId}
              />
            </span>
            <div>
              <span>
                {skillLabel(active, locale)}
                {group && group.skills.length > 1 && formName(active) ? ` · ${formName(active)}` : ""}
              </span>
              <h3>{active.name}</h3>
            </div>
          </div>
          <FeedbackDialog
            target={`${profile?.name ?? hero.code} · ${skillLabel(active, locale)} · ${active.name ?? ""}`}
            identity={`${hero.code}/${active.skillKey}`}
            revision={hero.revisionId}
            fields={[
              { label: text("Mô tả chiêu", "Ability description"), value: active.description ?? "" },
              ...(hasSkillSummary(active.summary)
                ? [{ label: text("Tóm tắt chiêu", "Ability summary"), value: active.summary }]
                : []),
              { label: text("Tên kỹ năng", "Ability name"), value: active.name ?? "" },
              ...rows.map((row) => ({ label: row.label!, value: row.display_values!.join(" / ") })),
            ]}
          />
        </header>
        {group && group.skills.length > 1 && (
          <SkillFormSwitch
            label={text("Dạng của chiêu", "Ability form")}
            value={active.skillKey}
            onChange={selectSkill}
            options={group.skills.map((skill) => ({
              key: skill.skillKey,
              label: formName(skill) || skill.name || skillLabel(skill, locale),
              title: skill.name ?? undefined,
              ariaLabel: `${formName(skill) || skillLabel(skill, locale)} · ${skill.name ?? ""}`,
              icon: (
                <span className="wiki-skill-form-icon">
                  <SkillIcon hero={hero} skill={skill} locale={locale} />
                </span>
              ),
            }))}
          />
        )}
        <div className="wiki-skill-meta">
          {/* The cooldown from the first to the last rank says more than the first rank alone. */}
          {[
            source?.tags,
            settledCooldown
              ? `${text("Hồi chiêu", "Cooldown")}: ${settledCooldown}`
              : cooldownRange
                ? `${text("Hồi chiêu", "Cooldown")}: ${cooldownRange}`
                : source?.cooldown?.display && localizedSkillCost(source.cooldown.display, locale),
            source?.energyCost?.display && localizedSkillCost(source.energyCost.display, locale),
          ].map((value, i) => (typeof value === "string" && value.trim() ? <span key={i}>{rich(value)}</span> : null))}
        </div>
        <SkillTraitTags heroId={hero.id} skill={active} kit={skills} traits={traits} />
        <SkillStateToggle
          states={stateIcons.map((icon) => localizedStateName(icon.label, locale))}
          value={state}
          onChange={(index) => setChosenState({ skillKey: active.skillKey, index })}
          normalLabel={text("Thường", "Normal")}
          label={text("Trạng thái của chiêu", "Ability state")}
          unnamed={text("Chưa đặt tên", "Unnamed")}
        />
        <SkillSummary
          key={`summary-${active.skillKey}`}
          summary={active.summary}
          locale={locale}
          render={rich}
          labelDescription={!!active.description}
        />
        {active.description ? (
          <div className="wiki-skill-prose" key={active.skillKey}>
            {rich(active.description)}
          </div>
        ) : (
          <p>{text("Chưa có mô tả được công bố.", "No description has been published.")}</p>
        )}
        {columns.length > 0 && rows.length > 0 && (
          <div className="wiki-rank-scroll" tabIndex={0} role="region" aria-label={tableLabel} ref={rankTable}>
            {/* The title sits outside the table so it stays in view while a narrow screen scrolls the ranks. */}
            <p className="wiki-rank-title" aria-hidden="true">
              {tableLabel}
            </p>
            <table>
              <caption className="sr-only">{tableLabel}</caption>
              <thead>
                <tr>
                  <th scope="col">{text("Thông số", "Stat")}</th>
                  {columns.map((label, i) => (
                    <th
                      scope="col"
                      key={i}
                      data-chosen={(chosenRank != null && columnRank(label) === chosenRank) || undefined}
                    >
                      {String(label).replace(/^(?:Lv\.?|Cấp)\s*(\d+)$/i, text("Cấp $1", "Lv $1"))}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((row, i) => (
                  <tr key={i}>
                    <th scope="row">{rich(localizedRankLabel(row.label!, locale))}</th>
                    {columns.map((label, j) => {
                      const cell = row.display_values?.[j]
                      const chosen = (chosenRank != null && columnRank(label) === chosenRank) || undefined
                      // Only the cooldown row reads the reduction; the game writes it as seconds with or without "s".
                      const reduced =
                        reduction > 0 && cell != null && isCooldownLabel(row.label)
                          ? /^(\d+(?:[.,]\d+)?)\s*(s|giây)?$/i.exec(String(cell).trim())
                          : null
                      return (
                        <td key={j} data-chosen={chosen}>
                          {cell == null
                            ? "—"
                            : reduced
                              ? `${reducedCooldown(Number(reduced[1]!.replace(",", ".")), reduction)}${reduced[2] ? "s" : ""}`
                              : rich(String(cell))}
                        </td>
                      )
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </article>
      {/* The other abilities stay in the page like closed tabs, so a reader of the markup finds the whole kit and not
          only the ability on screen. */}
      <div hidden>
        {skills
          .filter((skill) => skill.skillKey !== active.skillKey && skill.description)
          .map((skill) => (
            <section key={skill.skillKey}>
              <h3>{skill.name || skillLabel(skill, locale)}</h3>
              <div>{rich(skill.description ?? "")}</div>
            </section>
          ))}
      </div>
    </>
  )
}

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
      <HeroVideos handbook={handbook} />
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
