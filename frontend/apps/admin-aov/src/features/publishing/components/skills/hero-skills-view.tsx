import { useId, useLayoutEffect, useRef, useState, type ReactNode } from "react"
import { ChevronDown, Image, Layers3, List, PanelLeft } from "lucide-react"
import { Badge } from "@aov/ui/components/badge"
import { SkillFormSwitch } from "@aov/ui/components/skill-kit"
import { entryFace, formKeyOf, heroForms, kitEntries, type KitEntry } from "@aov/ui/lib/skill-variants"
import { cn } from "@aov/ui/lib/utils"
import type { Skill, Trait } from "@/lib/hero-types"
import { HeroAsset } from "../editing/hero-asset"
import { selectSkillTranslation, skillLabel, skillVariantLabel, slotKind } from "../../model/skills/hero-skills"
import type { TranslationTarget } from "../../model/hero-translation-model"
import { ImageCreditSummary } from "../assets/image-credit-summary"
import { SkillArtwork, skillImageMatch, useHeroSkillImages } from "./skill-artwork"
import { stateIconsOf } from "./skill-state-icons"
import { SkillDetail } from "./skill-detail"
import { SkillEntryView } from "./skill-entry-view"
import { SkillFormBar } from "./skill-form-bar"
import { SkillKitTiles } from "./skill-kit-tiles"
import { FlatSkillEditing, SkillEditorRail } from "./hero-skills-editing"

export type HeroSkillsLayout = "focus" | "flat"

export function HeroSkillsView({
  skills,
  traits,
  locale,
  heroId,
  selectedSkillKey,
  onSkillChange,
  layout: requestedLayout,
  onLayoutChange,
  onTranslate,
  action,
  activeEditor,
  locked = false,
}: {
  skills: Skill[]
  /** The hero's confirmed traits, shown as tags on the skills that give them. */
  traits?: readonly Trait[]
  locale: string
  heroId?: string
  selectedSkillKey?: string
  onSkillChange?: (key: string) => void
  layout?: HeroSkillsLayout
  onLayoutChange?: (layout: HeroSkillsLayout) => void
  onTranslate?: (target: TranslationTarget) => void
  action?: ReactNode
  activeEditor?: ReactNode
  locked?: boolean
}) {
  const [localKey, setLocalKey] = useState("")
  const [galleryOpen, setGalleryOpen] = useState(false)
  const [localLayout, setLocalLayout] = useState<HeroSkillsLayout>("focus")
  const layout = requestedLayout ?? localLayout
  const changeLayout = (next: HeroSkillsLayout) => (onLayoutChange ? onLayoutChange(next) : setLocalLayout(next))
  const choose = (key: string) => (onSkillChange ? onSkillChange(key) : setLocalKey(key))
  const panelId = useId()
  const rail = useRef<HTMLDivElement>(null)
  const selectedButton = useRef<HTMLButtonElement>(null)
  const ordered = [...skills].sort((a, b) => a.displayOrder - b.displayOrder)
  const current = ordered.find((skill) => skill.skillKey === (selectedSkillKey ?? localKey)) ?? ordered[0]
  const entries = kitEntries(skills)
  const entry = entries.find((candidate) => candidate.skills.some((skill) => skill.skillKey === current?.skillKey))
  const orderKey = entries.map((candidate) => candidate.key).join("\u0000")
  // Forms switch the whole kit at once, as in the game: the form on screen is the chosen skill's own when it is a
  // form, otherwise the last one picked.
  const forms = heroForms(entries)
  const [formChoice, setFormChoice] = useState<string | null>(null)
  const ownForm = entry?.kind === "FORM" && current ? formKeyOf(current) : null
  const form = ownForm ?? (forms.some((known) => known.key === formChoice) ? formChoice : (forms[0]?.key ?? null))
  const chooseForm = (key: string) => {
    setFormChoice(key)
    if (entry?.kind === "FORM") choose(entryFace(entry, key).skillKey)
  }
  const face = (candidate: KitEntry<Skill>) =>
    candidate === entry && candidate.kind === "FORM" && current ? current : entryFace(candidate, form)
  const formBar = (
    <SkillFormBar
      forms={forms}
      value={form}
      onChange={chooseForm}
      heroId={heroId}
      locale={locale}
      guessed={entries.some((candidate) => candidate.kind === "FORM" && !slotKind(candidate.skills[0]!, skills)?.set)}
      disabled={locked}
    />
  )
  useLayoutEffect(() => {
    const reveal = () => {
      if (!rail.current || !selectedButton.current) return
      const bounds = rail.current.getBoundingClientRect()
      const selected = selectedButton.current.getBoundingClientRect()
      if (rail.current.scrollWidth > rail.current.clientWidth) {
        if (selected.left < bounds.left) rail.current.scrollLeft += selected.left - bounds.left
        else if (selected.right > bounds.right) rail.current.scrollLeft += selected.right - bounds.right
      }
      if (rail.current.scrollHeight > rail.current.clientHeight) {
        if (selected.top < bounds.top) rail.current.scrollTop += selected.top - bounds.top
        else if (selected.bottom > bounds.bottom) rail.current.scrollTop += selected.bottom - bounds.bottom
      }
    }
    reveal()
    if (typeof ResizeObserver === "undefined" || !rail.current) return
    const observer = new ResizeObserver(reveal)
    observer.observe(rail.current)
    return () => observer.disconnect()
  }, [current?.skillKey, orderKey, locale, layout])
  const images = useHeroSkillImages(heroId)
  const assigned = new Set(
    skills
      .filter((skill) => !skill.iconAssetId)
      .map((skill) => skillImageMatch(skill, images.data ?? [])?.id)
      .filter(Boolean),
  )
  const explicitAssets = new Set(
    skills.flatMap((skill) => [skill.iconAssetId, ...stateIconsOf(skill).map((icon) => icon.assetId)]).filter(Boolean),
  )
  const unused = (images.data ?? []).filter((image) => !assigned.has(image.id) && !explicitAssets.has(image.assetId))
  // Reading follows the Wiki: the forms, a row of skill tiles, then the skill with its enhanced versions and further
  // casts attached; the credits sit at the foot. The editor keeps its rail.
  const compact = !activeEditor && !action
  const layoutSwitch = current && (
    <div
      role="group"
      aria-label="Cách hiển thị kỹ năng"
      className={cn(
        "flex w-fit shrink-0 flex-wrap gap-1 rounded-lg bg-muted/50 p-1",
        // A flat view stays reachable on a phone so it can be switched back; otherwise the space goes to the skills.
        !compact && layout === "focus" && "hidden @min-[500px]/skills:flex",
        // Beside the tiles on a phone it stands upright, so the kit keeps the width.
        compact && layout === "focus" && "@max-[639px]/skills:flex-col",
      )}
    >
      {(
        [
          ["focus", PanelLeft, "Tập trung"],
          ["flat", List, "Dạng phẳng"],
        ] as const
      ).map(([mode, Icon, label]) => (
        <button
          key={mode}
          type="button"
          aria-pressed={layout === mode}
          disabled={locked}
          title={label}
          className={cn(
            "flex items-center rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring",
            compact ? "size-8 justify-center" : "min-h-9 gap-2 px-3 text-xs font-medium",
            layout === mode ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
          )}
          onClick={() => changeLayout(mode)}
        >
          <Icon className="size-3.5" />
          <span className={compact ? "sr-only" : undefined}>{label}</span>
        </button>
      ))}
    </div>
  )
  // The forms of one slot switch in place, like the switch button beside the skills in the game.
  const variantSwitch = (variants: Skill[]) => (
    <SkillFormSwitch
      label="Chuyển biến thể kỹ năng"
      disabled={locked}
      value={current.skillKey}
      onChange={choose}
      options={variants.map((skill) => {
        const label = skill.formKey || skillVariantLabel(skill, skills) || skillLabel(skill)
        const name = selectSkillTranslation(skill, locale)?.name || skillLabel(skill)
        return {
          key: skill.skillKey,
          label,
          title: name,
          ariaLabel: `${label} · ${name}`,
          icon: <SkillArtwork skill={skill} heroId={heroId} className="size-5" />,
        }
      })}
    />
  )
  const credits = (
    <ImageCreditSummary
      label="ảnh kỹ năng"
      assetIds={skills.map((skill) => skill.iconAssetId || skillImageMatch(skill, images.data ?? [])?.assetId)}
    />
  )
  const read = (candidate: KitEntry<Skill>) => (
    <SkillEntryView
      entry={candidate}
      shown={face(candidate)}
      activeKey={current?.skillKey}
      kit={skills}
      traits={traits}
      locale={locale}
      heroId={heroId}
      onTranslate={onTranslate}
    />
  )
  return (
    <div className="@container/skills min-w-0 space-y-5">
      {!compact && (current || action) && (
        <div className="flex flex-wrap items-center gap-3">
          {layoutSwitch}
          {credits}
          {action && <div className="ml-auto">{action}</div>}
        </div>
      )}
      {compact && current && entry && layout === "focus" ? (
        <div className="min-w-0 space-y-4">
          {formBar}
          <div className="flex items-start gap-2">
            <SkillKitTiles
              entries={entries}
              face={face}
              activeKey={current.skillKey}
              locale={locale}
              heroId={heroId}
              panelId={panelId}
              disabled={locked}
              onChoose={choose}
              railRef={rail}
              selectedRef={selectedButton}
            />
            {layoutSwitch}
          </div>
          <div
            id={panelId}
            role="region"
            aria-label="Chi tiết kỹ năng"
            aria-live="polite"
            aria-atomic="false"
            className="min-w-0 space-y-4"
          >
            <div key={entry.key} className="min-w-0">
              {read(entry)}
            </div>
          </div>
        </div>
      ) : current && layout === "focus" ? (
        <div className="grid min-w-0 gap-5 @min-[760px]/skills:grid-cols-[210px_minmax(0,1fr)] @min-[760px]/skills:gap-6">
          <SkillEditorRail
            entries={entries}
            skills={skills}
            current={current}
            locale={locale}
            heroId={heroId}
            panelId={panelId}
            locked={locked}
            onChoose={choose}
            railRef={rail}
            selectedRef={selectedButton}
          />
          <div
            id={panelId}
            role="region"
            aria-label="Chi tiết kỹ năng"
            aria-live={activeEditor ? "off" : "polite"}
            aria-atomic="false"
            className="flex min-w-0 flex-col gap-5 @min-[760px]/skills:border-l @min-[760px]/skills:pl-6"
            data-review-skill={current.skillKey}
          >
            <SkillDetail
              onTranslate={onTranslate}
              key={activeEditor ? "editing" : (entry?.key ?? current.skillKey)}
              editor={activeEditor}
              skill={current}
              kit={skills}
              traits={traits}
              locale={locale}
              heroId={heroId}
              variant={
                entry && entry.skills.length > 1 ? current.formKey || skillVariantLabel(current, skills) : undefined
              }
              kind={entry?.kind ?? null}
              states={entry && entry.skills.length > 1 && variantSwitch(entry.skills)}
            />
          </div>
        </div>
      ) : current && activeEditor ? (
        <FlatSkillEditing
          entries={entries}
          skills={skills}
          traits={traits}
          current={current}
          locale={locale}
          heroId={heroId}
          locked={locked}
          activeEditor={activeEditor}
          onChoose={choose}
          onTranslate={onTranslate}
        />
      ) : current ? (
        <div role="region" aria-label="Tất cả kỹ năng" className="min-w-0 space-y-5">
          {compact ? (
            // The switch back stays at hand: beside the forms on a wide panel, above them on a phone.
            <div className="flex flex-col-reverse items-end gap-2 @min-[640px]/skills:flex-row @min-[640px]/skills:items-start">
              <div className="w-full min-w-0 empty:hidden @min-[640px]/skills:flex-1">{formBar}</div>
              {layoutSwitch}
            </div>
          ) : (
            formBar
          )}
          <div className="divide-y">
            {entries.map((candidate) => (
              <section
                key={candidate.key}
                aria-label={`${skillLabel(face(candidate))} · ${selectSkillTranslation(face(candidate), locale)?.name || skillLabel(face(candidate))}`}
                className="min-w-0 py-6 first:pt-0 last:pb-0"
              >
                {read(candidate)}
              </section>
            ))}
          </div>
        </div>
      ) : (
        <div className="rounded-xl bg-muted/30 p-6 text-center">
          <Layers3 className="mx-auto mb-3 size-7 text-muted-foreground" aria-hidden="true" />
          <p className="text-sm text-muted-foreground">Chưa có nội dung kỹ năng trong bản dữ liệu này.</p>
        </div>
      )}
      {compact && current && <div className="border-t pt-3">{credits}</div>}
      {/* The editor brings its own tray of unused images with actions; this gallery is for reading. */}
      {compact && unused.length > 0 && (
        <details className="group -mt-2" onToggle={(event) => setGalleryOpen(event.currentTarget.open)}>
          <summary className="flex cursor-pointer list-none items-center gap-2 text-sm text-muted-foreground hover:text-foreground [&::-webkit-details-marker]:hidden">
            <Image className="size-4" aria-hidden="true" />
            Ảnh chưa gắn nội dung
            <Badge variant="secondary" className="ml-1 tabular-nums">
              {unused.length}
            </Badge>
            <ChevronDown className="ml-auto size-4 transition-transform group-open:rotate-180" aria-hidden="true" />
          </summary>
          {galleryOpen && (
            <div className="mt-4 grid grid-cols-3 gap-4 @min-[500px]/skills:grid-cols-5 @min-[760px]/skills:grid-cols-7">
              {unused.map((image) => (
                <div key={image.id} className="min-w-0 space-y-2 text-center">
                  <HeroAsset
                    id={image.assetId}
                    alt={image.label || image.sourceFilename}
                    className="mx-auto size-14 rounded-full"
                    frameAspectRatio={1}
                    preview
                  />
                  <p className="text-xs leading-5 text-muted-foreground">
                    {image.sourceSlot === 0 ? "Nội tại" : `Chiêu ${image.sourceSlot}`}
                    <span className="block">Ảnh {image.variantNo}</span>
                  </p>
                </div>
              ))}
            </div>
          )}
        </details>
      )}
    </div>
  )
}
