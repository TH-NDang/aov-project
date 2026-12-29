import { useRef } from "react"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { heroForms, kitEntries } from "@aov/ui/lib/skill-variants"
import { SwipePanes } from "../../../components/swipe-panes"
import type { HeroDetail } from "../../../lib/hero-api"
import { useCooldownReduction } from "../../../lib/use-cooldown-reduction"
import { isReducible } from "../model/ability-numbers"
import { AbilityReading } from "./ability-reading"
import { AbilityTabs } from "./ability-tabs"
import { CooldownCut } from "./cooldown-cut"
import type { Handbook } from "./hero-handbook"
import { useHeroTraits } from "./use-hero-traits"
import "./ability-panel.css"

/**
 * The kit and the chosen ability, every version of it at once: nothing switches forms, and nothing opens over the page.
 * Read whole, the tabs give way to every ability written out one under another.
 *
 * Going from one ability to another moves nothing else on the page (owner, 29/12/2026). A wide page lays all abilities in
 * one place, as tall as the tallest, with only the chosen one to be seen. A phone has them side by side to swipe through.
 */
export function AbilityPanel({ hero, handbook, whole }: { hero: HeroDetail; handbook: Handbook; whole: boolean }) {
  const { text, skills, active, version, selectSkill } = handbook
  const compact = usePageLayout() === "compact"
  const row = useRef<HTMLDivElement>(null)
  const marker = useRef<HTMLElement>(null)
  const [reduction, setReduction] = useCooldownReduction()
  const traits = useHeroTraits(hero)
  const kit = kitEntries(skills)
  if (!active)
    return (
      <p>
        {text("Chưa có kỹ năng được công bố tại phiên bản này.", "No abilities have been published for this version.")}
      </p>
    )
  const chosen = Math.max(
    kit.findIndex((entry) => entry.skills.some((skill) => skill.skillKey === active.skillKey)),
    0,
  )
  const choose = (at: number) => selectSkill(kit[at]!.skills[0]!.skillKey)
  const readings = kit.map((entry) => (
    <AbilityReading
      key={entry.key}
      hero={hero}
      entry={entry}
      kit={kit}
      traits={traits}
      reduction={reduction}
      whole={whole}
    />
  ))
  const swipes = compact && !whole
  return (
    <div className="wiki-kit">
      {!whole && (
        <AbilityTabs
          hero={hero}
          entries={kit}
          changedSkills={version.changedSkills}
          chosen={chosen}
          hasForms={heroForms(kit).length > 1}
          row={swipes ? row : undefined}
          marker={swipes ? marker : undefined}
          onChoose={choose}
        />
      )}
      {whole ? (
        readings
      ) : swipes ? (
        <SwipePanes chosen={chosen} marker={marker} tabs={row} onChoose={choose} panes={readings} fromTop />
      ) : (
        <div className="wiki-kit-place">
          {readings.map((reading, at) => (
            <div
              key={kit[at]!.key}
              className="wiki-kit-pane"
              data-chosen={at === chosen || undefined}
              inert={at !== chosen}
            >
              {reading}
            </div>
          ))}
        </div>
      )}
      {skills.some(isReducible) && <CooldownCut value={reduction} onChange={setReduction} />}
    </div>
  )
}
