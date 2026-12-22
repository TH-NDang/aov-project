import type { Ref } from "react"
import type { SkillVariantKind } from "@aov/ui/lib/skill-kit"
import { SkillIcon } from "../../../components/hero-skill-icon"
import { WikiTip } from "../../../components/wiki-tip"
import { useWikiContext, useWikiText } from "../../../context/wiki-context"
import type { HeroDetail, PublicSkill } from "../../../lib/hero-api"
import { skillLabel } from "./skill-slot-label"
import { VariantKindMark, kindValue, useVariantKindName } from "./skill-variant-kind"
import "./ability-tabs.css"

export interface AbilityTab {
  key: string
  skill: PublicSkill
  /** The kind of a further version read under the ability, whose mark sits on the picture's corner. */
  extra: SkillVariantKind | null
  /** Changed in the version being read. */
  changed: boolean
}

/**
 * The kit as one row over the ability being read: a picture and a slot each, with the name where the page is wide. A
 * line under the row marks the chosen one; given `marker`, that line follows the finger on the abilities below
 * (`AbilitySwipe`) instead of moving by itself.
 */
export function AbilityTabs({
  hero,
  tabs,
  chosen,
  marker,
  onChoose,
}: {
  hero: HeroDetail
  tabs: readonly AbilityTab[]
  chosen: number
  marker?: Ref<HTMLElement>
  onChoose: (at: number) => void
}) {
  const { locale } = useWikiContext()
  const text = useWikiText()
  const kindName = useVariantKindName()
  return (
    <div
      className="wiki-kit-tabs"
      data-many={tabs.length >= 5 ? "" : undefined}
      role="group"
      aria-labelledby="wiki-kit-title"
      style={{ "--wiki-kit-count": tabs.length } as React.CSSProperties}
    >
      {tabs.map(({ key, skill, extra, changed }, at) => (
        <button
          type="button"
          key={key}
          aria-label={[
            skillLabel(skill, locale),
            skill.name || "",
            extra && kindName(extra),
            changed && text("có thay đổi", "changed"),
          ]
            .filter(Boolean)
            .join(" · ")}
          aria-pressed={at === chosen}
          onClick={() => onChoose(at)}
        >
          <span className="wiki-kit-tab-art">
            <SkillIcon hero={hero} skill={skill} locale={locale} className="wiki-kit-tab-icon" />
            {extra && (
              <span className="wiki-kit-tab-extra" data-kind={kindValue(extra)} aria-hidden="true">
                <VariantKindMark kind={extra} />
              </span>
            )}
            {changed && (
              <WikiTip title={text("Đổi ở bản đang xem", "Changed in this version")}>
                <i className="wiki-kit-tab-changed" aria-hidden="true" />
              </WikiTip>
            )}
          </span>
          <span>
            <small>{skillLabel(skill, locale)}</small>
            <strong>{skill.name || text("Chưa rõ tên", "Unnamed ability")}</strong>
          </span>
        </button>
      ))}
      <i
        className="wiki-kit-marker"
        ref={marker}
        data-follows={marker ? "" : undefined}
        style={marker ? undefined : ({ "--wiki-kit-at": chosen } as React.CSSProperties)}
        aria-hidden="true"
      />
    </div>
  )
}
