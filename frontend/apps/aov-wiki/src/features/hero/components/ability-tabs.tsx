import type { CSSProperties, Ref } from "react"
import type { KitEntry } from "@aov/ui/lib/skill-variants"
import { SkillIcon } from "../../../components/hero-skill-icon"
import { WikiTip } from "../../../components/wiki-tip"
import { useWikiContext, useWikiText } from "../../../context/wiki-context"
import type { HeroDetail, PublicSkill } from "../../../lib/hero-api"
import { localizedFormName, localizedStateName } from "../../../lib/hero-skill-labels"
import { skillLabel } from "./skill-slot-label"
import "./ability-tabs.css"

/** The most pictures a tab has room for. */
const PICTURES = 3

interface Face {
  skill: PublicSkill
  state?: string
}

/** The pictures an ability goes by, its forms and its states, each once. */
function facesOf(hero: HeroDetail, { skills }: KitEntry<PublicSkill>): Face[] {
  const seen = new Set<string | undefined>()
  return skills
    .flatMap((skill): Face[] => [
      { skill },
      ...(skill.stateIcons ?? []).flatMap(({ assetId }) => (assetId ? [{ skill, state: assetId }] : [])),
    ])
    .filter(({ skill, state }) => {
      const media = state ? hero.skillStateMedia?.[state] : hero.skillMedia?.[skill.skillKey]
      const url = media?.currentVersion?.url
      return !seen.has(url) && seen.add(url)
    })
    .slice(0, PICTURES)
}

// vi-only: names of versions matched as editors record them, never shown.
const STAGE = /^giai đoạn/i
// vi-only: the name of a second version that has none, looked up in the reader's language before it is shown.
const SECOND_VERSION = "Cường hóa"

/** What a tab says of its ability before it is opened: how many versions there are, which one it gains, or none. */
function useVersionNote(hasForms: boolean) {
  const { locale } = useWikiContext()
  const text = useWikiText()
  return ({ kind, skills }: KitEntry<PublicSkill>): { words: string; quiet?: boolean } => {
    const n = skills.length
    if (kind === "FORM") return { words: text(`${n} dạng`, `${n} forms`) }
    const second = skills[1]?.formKey?.trim()
    if (kind === "RECAST")
      return {
        words: second && STAGE.test(second) ? text(`${n} giai đoạn`, `${n} stages`) : text(`${n} lần`, `${n} casts`),
      }
    if (n > 1) return { words: `+ ${localizedFormName(second || SECOND_VERSION, locale)}` }
    const states = skills[0]!.stateIcons ?? []
    if (states.some((state) => !state.assetId && state.effect))
      return { words: text(`${states.length} trạng thái`, `${states.length} states`) }
    const gained = states.find((state) => state.assetId)
    if (gained) return { words: `+ ${localizedStateName(gained.label, locale)}` }
    return { words: hasForms ? text("Không đổi", "Unchanged") : "", quiet: true }
  }
}

/**
 * The kit as one row over the ability being read: each ability's pictures, its slot and whether it comes in other versions,
 * so a reader knows before pressing. A line under the row marks the chosen one; given `marker`, that line follows the
 * finger on the abilities below (`SwipePanes`) instead of moving by itself.
 */
export function AbilityTabs({
  hero,
  entries,
  changedSkills,
  chosen,
  hasForms,
  row,
  marker,
  onChoose,
}: {
  hero: HeroDetail
  entries: readonly KitEntry<PublicSkill>[]
  /** The skills changed in the version being read. */
  changedSkills: ReadonlySet<string>
  chosen: number
  /** Whether the hero has forms, which an ability may keep out of. */
  hasForms: boolean
  row?: Ref<HTMLDivElement>
  marker?: Ref<HTMLElement>
  onChoose: (at: number) => void
}) {
  const { locale } = useWikiContext()
  const text = useWikiText()
  const noteOf = useVersionNote(hasForms)
  const notes = entries.map(noteOf)
  // All tabs keep the line of the notes when one has it, so none stands higher than another.
  const noted = notes.some((note) => note.words)
  return (
    <div
      ref={row}
      className="wiki-kit-tabs"
      role="group"
      aria-labelledby="wiki-kit-title"
      style={{ "--wiki-kit-count": entries.length } as CSSProperties}
    >
      {entries.map((entry, at) => {
        const lead = entry.skills[0]!
        const faces = facesOf(hero, entry)
        const changed = entry.skills.some((skill) => changedSkills.has(skill.skillKey))
        const { words, quiet } = notes[at]!
        return (
          <button
            type="button"
            key={entry.key}
            aria-label={[skillLabel(lead, locale), lead.name, words, changed && text("có thay đổi", "changed")]
              .filter(Boolean)
              .join(" · ")}
            aria-pressed={at === chosen}
            onClick={() => onChoose(at)}
          >
            <span className="wiki-kit-tab-art" data-pictures={faces.length}>
              {faces.map((face, n) => (
                <SkillIcon
                  key={n}
                  hero={hero}
                  skill={face.skill}
                  stateAssetId={face.state}
                  locale={locale}
                  className="wiki-kit-tab-icon"
                />
              ))}
              {changed && (
                <WikiTip title={text("Đổi ở bản đang xem", "Changed in this version")}>
                  <i className="wiki-kit-tab-changed" aria-hidden="true" />
                </WikiTip>
              )}
            </span>
            <span className="wiki-kit-tab-slot">{skillLabel(lead, locale)}</span>
            {noted && <small data-quiet={quiet || undefined}>{words || "\u00a0"}</small>}
          </button>
        )
      })}
      <i
        className="wiki-kit-marker plate-tabs-mark"
        ref={marker}
        data-follows={marker ? "" : undefined}
        style={marker ? undefined : ({ "--wiki-swipe-at": chosen } as CSSProperties)}
        aria-hidden="true"
      />
    </div>
  )
}
