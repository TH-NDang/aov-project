import { useId, useLayoutEffect, useRef, useState, type ReactNode } from "react"
import { ArrowLeftRight, ChevronDown, Image, Layers3, List, PanelLeft, Pencil } from "lucide-react"
import { Badge } from "@aov/ui/components/badge"
import { cn } from "@aov/ui/lib/utils"
import { AdminEntityText } from "../../../terminology/catalog"
import { HeroAsset } from "../editing/hero-asset"
import {
  groupHeroSkills,
  selectSkillTranslation,
  skillLabel,
  skillVariantLabel,
  slotKind,
  variantKindLabels,
} from "../../model/skills/hero-skills"
import { SkillArtwork, SkillArtworkStack, skillImageMatch, useHeroSkillImages } from "./skill-artwork"
import { SkillSourceBadges, SkillSourceDetails } from "../import/hero-source-details"
import { ImageCreditSummary } from "../assets/image-credit-summary"
import type { Skill } from "@/lib/hero-types"
import { HeroTranslationNotice } from "../workspace/hero-translation-notice"
import { PatchCaptureLink } from "../captures/patch-capture-panel"
import { captureGroupKeys } from "../../model/captures/patch-capture-model"
import { translatedText, sectionTextFields, type TranslationTarget } from "../../model/hero-translation-model"
import { SkillStateSwitch, skillInState, stateIconsOf } from "./skill-state-icons"
import { SkillSummaryText } from "./skill-summary-field"
import { conditionLabel } from "./skill-condition-field"
import { SkillFormSwitch, SkillVariantDots } from "@aov/ui/components/skill-kit"

export type HeroSkillsLayout = "focus" | "flat"

export function HeroSkillsView({
  skills,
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
  const groups = groupHeroSkills(skills)
  const currentGroup = groups.find((group) => group.skills.some((skill) => skill.skillKey === current?.skillKey))
  const orderKey = groups.map((group) => group.key).join("\u0000")
  const manySkills = groups.length > 6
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
  // Reading keeps the page light: a strip of skill icons on top, the credits at the foot. The editor keeps its rail.
  const compact = !activeEditor && !action
  const layoutSwitch = current && (
    <div
      role="group"
      aria-label="Cách hiển thị kỹ năng"
      className={cn(
        "flex w-fit shrink-0 flex-wrap gap-1 rounded-lg bg-muted/50 p-1",
        // A flat view stays reachable on a phone so it can be switched back; otherwise the space goes to the skills.
        !compact && layout === "focus" && "hidden @min-[500px]/skills:flex",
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
  return (
    <div className="@container/skills min-w-0 space-y-5">
      {!compact && (current || action) && (
        <div className="flex flex-wrap items-center gap-3">
          {layoutSwitch}
          {credits}
          {action && <div className="ml-auto">{action}</div>}
        </div>
      )}
      {compact && current && layout === "flat" && <div className="flex justify-end">{layoutSwitch}</div>}
      {compact && current && layout === "focus" ? (
        <div className="min-w-0 space-y-4">
          <div className="flex items-start gap-2">
            <div
              ref={rail}
              role="group"
              aria-label="Chọn kỹ năng"
              className="flex min-w-0 flex-1 gap-1 overflow-x-auto overscroll-x-contain border-b"
            >
              {groups.map((group) => {
                const active = group.skills.some((skill) => skill.skillKey === current.skillKey)
                const skill = active ? current : group.skills[0]!
                const name = selectSkillTranslation(skill, locale)?.name || skillLabel(skill)
                const variant = skillVariantLabel(skill, skills)
                const multiple = group.skills.length > 1
                return (
                  <button
                    key={group.key}
                    ref={active ? selectedButton : undefined}
                    type="button"
                    aria-pressed={active}
                    aria-controls={panelId}
                    disabled={locked}
                    title={name}
                    aria-label={`${skillLabel(skill)} · ${name}${multiple ? ` · ${group.skills.length} biến thể` : skill.formKey ? ` · ${skill.formKey}` : variant ? ` · ${variant}` : ""}`}
                    // Marked like a tab: a bar under the chosen skill, the others dimmed until hovered.
                    className={cn(
                      "group relative flex w-[4.5rem] shrink-0 flex-col items-center gap-1.5 rounded-t-md px-1 pt-1 pb-2.5 outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset",
                      active &&
                        "after:absolute after:inset-x-3 after:bottom-0 after:h-0.5 after:rounded-full after:bg-primary",
                    )}
                    onClick={() => choose(skill.skillKey)}
                  >
                    <span
                      className={cn(
                        "transition-opacity",
                        !active && "opacity-55 group-hover:opacity-100 group-disabled:group-hover:opacity-55",
                      )}
                    >
                      {multiple ? (
                        <SkillArtworkStack skills={group.skills} heroId={heroId} selectedSkillKey={skill.skillKey} />
                      ) : (
                        <SkillArtwork skill={skill} heroId={heroId} className="size-10" />
                      )}
                    </span>
                    <span
                      className={cn(
                        "type-meta max-w-full truncate",
                        active ? "text-foreground" : "group-hover:text-foreground",
                      )}
                    >
                      {skillLabel(skill)}
                    </span>
                    <SkillVariantDots count={group.skills.length} active={group.skills.indexOf(skill)} />
                  </button>
                )
              })}
            </div>
            {layoutSwitch}
          </div>
          <div
            id={panelId}
            role="region"
            aria-label="Chi tiết kỹ năng"
            aria-live="polite"
            aria-atomic="false"
            className="min-w-0 space-y-4"
            data-review-skill={current.skillKey}
          >
            <SkillDetail
              onTranslate={onTranslate}
              key={currentGroup?.key ?? current.skillKey}
              skill={current}
              locale={locale}
              heroId={heroId}
              variant={skillVariantLabel(current, skills)}
              kind={slotKind(current, skills)}
              states={currentGroup && currentGroup.skills.length > 1 && variantSwitch(currentGroup.skills)}
            />
          </div>
        </div>
      ) : current && layout === "focus" ? (
        <div className="grid min-w-0 gap-5 @min-[760px]/skills:grid-cols-[210px_minmax(0,1fr)] @min-[760px]/skills:gap-6">
          <div
            ref={rail}
            role="group"
            aria-label="Chọn kỹ năng"
            className={cn(
              "flex min-w-0 content-start gap-2 @min-[760px]/skills:flex-col",
              manySkills
                ? "flex-nowrap overflow-x-auto overflow-y-hidden overscroll-x-contain pb-2 @min-[760px]/skills:max-h-[min(70dvh,42rem)] @min-[760px]/skills:overflow-x-hidden @min-[760px]/skills:overflow-y-auto @min-[760px]/skills:overscroll-y-contain @min-[760px]/skills:pr-1"
                : "flex-wrap",
            )}
          >
            {groups.map((group) => {
              const active = group.skills.some((skill) => skill.skillKey === current.skillKey)
              const skill = active ? current : group.skills[0]!
              const text = selectSkillTranslation(skill, locale)
              const name = text?.name || skillLabel(skill)
              const variant = skillVariantLabel(skill, skills)
              const multiple = group.skills.length > 1
              return (
                <button
                  key={group.key}
                  ref={active ? selectedButton : undefined}
                  type="button"
                  aria-pressed={active}
                  aria-controls={panelId}
                  disabled={locked}
                  aria-label={`${skillLabel(skill)} · ${name}${multiple ? ` · ${group.skills.length} biến thể` : skill.formKey ? ` · ${skill.formKey}` : variant ? ` · ${variant}` : ""}`}
                  className={cn(
                    "flex min-w-0 flex-col items-center gap-2 rounded-xl border p-2.5 text-center transition-colors outline-none hover:bg-muted/60 focus-visible:ring-2 focus-visible:ring-ring @min-[760px]/skills:basis-auto @min-[760px]/skills:flex-none @min-[760px]/skills:flex-row @min-[760px]/skills:p-3 @min-[760px]/skills:text-left",
                    manySkills ? "w-28 shrink-0 flex-none @min-[760px]/skills:w-full" : "basis-24 flex-1",
                    active ? "border-primary/40 bg-primary/8" : "border-transparent bg-muted/25",
                  )}
                  onClick={() => choose(skill.skillKey)}
                >
                  {multiple ? (
                    <SkillArtworkStack skills={group.skills} heroId={heroId} selectedSkillKey={skill.skillKey} />
                  ) : (
                    <SkillArtwork skill={skill} heroId={heroId} className="size-11" />
                  )}
                  <span className="min-w-0 space-y-1">
                    <span className="block text-xs font-medium tracking-wide text-muted-foreground">
                      {skillLabel(skill)}
                    </span>
                    <span className={cn("block line-clamp-2 text-xs leading-5", active && "font-semibold")}>
                      {name}
                    </span>
                    {skill.formKey && (
                      <span className="block truncate text-xs text-muted-foreground">{skill.formKey}</span>
                    )}
                    {multiple ? (
                      <span className="flex items-center justify-center gap-1 text-xs text-muted-foreground @min-[760px]/skills:justify-start">
                        <ArrowLeftRight className="size-3" />
                        {group.skills.length} biến thể
                      </span>
                    ) : (
                      variant && <span className="block text-xs text-muted-foreground">{variant}</span>
                    )}
                  </span>
                </button>
              )
            })}
          </div>
          <div
            id={panelId}
            role="region"
            aria-label="Chi tiết kỹ năng"
            aria-live={activeEditor ? "off" : "polite"}
            aria-atomic="false"
            className="min-w-0 space-y-5 @min-[760px]/skills:border-l @min-[760px]/skills:pl-6"
            data-review-skill={current.skillKey}
          >
            <SkillDetail
              onTranslate={onTranslate}
              key={activeEditor ? "editing" : (currentGroup?.key ?? current.skillKey)}
              editor={activeEditor}
              skill={current}
              locale={locale}
              heroId={heroId}
              variant={skillVariantLabel(current, skills)}
              kind={slotKind(current, skills)}
              states={currentGroup && currentGroup.skills.length > 1 && variantSwitch(currentGroup.skills)}
            />
          </div>
        </div>
      ) : current ? (
        <div role="region" aria-label="Tất cả kỹ năng" className="divide-y">
          {groups.map((group, groupIndex) => (
            <section
              key={activeEditor ? groupIndex : group.key}
              aria-label={
                group.skills.length > 1
                  ? `Nhóm ${skillLabel(group.skills[0]!)} · ${group.skills.length} biến thể`
                  : `Kỹ năng ${selectSkillTranslation(group.skills[0]!, locale)?.name || skillLabel(group.skills[0]!)}`
              }
              className="min-w-0 py-5 first:pt-0 last:pb-0"
            >
              {group.skills.length > 1 && (
                <header className="mb-5 flex items-center gap-3 border-b pb-4">
                  <SkillArtworkStack skills={group.skills} heroId={heroId} selectedSkillKey={current.skillKey} />
                  <div className="min-w-0">
                    <p className="font-semibold">{skillLabel(group.skills[0]!)}</p>
                    <p className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground">
                      <ArrowLeftRight className="size-3" />
                      {group.skills.length} biến thể
                    </p>
                  </div>
                </header>
              )}
              <div className="divide-y">
                {group.skills.map((skill, variantIndex) => (
                  <article
                    data-review-skill={skill.skillKey}
                    key={activeEditor ? variantIndex : skill.skillKey}
                    aria-label={`${selectSkillTranslation(skill, locale)?.name || skillLabel(skill)}${skill.formKey ? ` · ${skill.formKey}` : skillVariantLabel(skill, skills) ? ` · ${skillVariantLabel(skill, skills)}` : ""}`}
                    className="space-y-5 py-5 first:pt-0 last:pb-0"
                  >
                    <SkillDetail
                      editor={skill === current ? activeEditor : undefined}
                      onTranslate={onTranslate}
                      skill={skill}
                      locale={locale}
                      heroId={heroId}
                      variant={skillVariantLabel(skill, skills)}
                      kind={slotKind(skill, skills)}
                    />
                    {activeEditor && skill !== current && (
                      <button
                        type="button"
                        disabled={locked}
                        className="inline-flex items-center gap-2 text-sm font-medium"
                        onClick={() => choose(skill.skillKey)}
                      >
                        <Pencil className="size-4" /> Chỉnh sửa chiêu này
                      </button>
                    )}
                  </article>
                ))}
              </div>
            </section>
          ))}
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

function SkillDetail({
  skill,
  locale,
  heroId,
  variant,
  kind,
  states,
  editor,
  onTranslate,
}: {
  skill: Skill
  locale: string
  heroId?: string
  variant?: string
  /** The kind of the slot's variants, and whether an editor set it rather than the Wiki reading it from the names. */
  kind?: ReturnType<typeof slotKind>
  states?: ReactNode
  editor?: ReactNode
  onTranslate?: (target: TranslationTarget) => void
}) {
  const text = translatedText(skill.translations, locale, sectionTextFields.SKILLS)
  // A state only swaps the picture; the text below stays the skill's own.
  const [state, setState] = useState<number | null>(null)
  if (editor)
    return (
      <>
        {states}
        {editor}
      </>
    )
  return (
    <>
      <header className="flex flex-wrap items-start gap-3">
        <SkillArtwork skill={skillInState(skill, state)} heroId={heroId} className="size-12" preview />
        <div className="min-w-0 flex-1 space-y-1.5">
          <h4 className="type-section-title break-words">{text?.name || skillLabel(skill)}</h4>
          <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
            <span>{skillLabel(skill)}</span>
            {skill.formKey && (
              <Badge variant="outline" className="max-w-full break-all whitespace-normal">
                {skill.formKey}
              </Badge>
            )}
            {variant && <Badge variant="outline">{variant}</Badge>}
            {kind && (
              <Badge variant="secondary" title={kind.set ? undefined : "Chưa chọn loại, Wiki đoán từ tên biến thể"}>
                {variantKindLabels[kind.kind]}
                {!kind.set && " · tự đoán"}
              </Badge>
            )}
            <SkillSourceBadges skill={skill} />
          </div>
        </div>
        <HeroTranslationNotice
          rows={skill.translations}
          locale={locale}
          fields={sectionTextFields.SKILLS}
          section="SKILLS"
          entryKey={skill.skillKey}
          onTranslate={onTranslate}
        />
        <PatchCaptureLink groupKey={captureGroupKeys.skill(skill.skillKey)} name={text?.name || skillLabel(skill)} />
        {/* The form switch sits with the name it changes; on a narrow panel it takes its own line. */}
        {states && <div className="basis-full">{states}</div>}
      </header>
      <SkillStateSwitch skill={skill} state={state} onState={setState} />
      {text?.condition && (
        <p className="type-body break-words [overflow-wrap:anywhere]">
          <span className="type-label text-muted-foreground">{conditionLabel(kind?.kind ?? null)}: </span>
          <AdminEntityText text={text.condition} />
        </p>
      )}
      {text?.summary && <SkillSummaryText text={text.summary} />}
      {text?.description ? (
        <div className="space-y-1">
          {/* Named only beside a summary, to tell the two texts apart. */}
          {text.summary && <p className="type-label text-muted-foreground">Mô tả đầy đủ</p>}
          <div className="type-body whitespace-pre-wrap break-words leading-7 [overflow-wrap:anywhere]">
            <AdminEntityText text={text.description} />
          </div>
        </div>
      ) : (
        <p className="rounded-lg bg-muted/40 px-3 py-2.5 text-sm text-muted-foreground">
          Chưa có mô tả kỹ năng{text ? ` bằng ${text.locale}` : ` bằng ${locale}`}.
        </p>
      )}
      <SkillSourceDetails skill={skill} collapseSources showBadges={false} />
    </>
  )
}
