import { SkillText } from "@aov/ui/components/skill-text"
import { SkillIcon } from "../../../components/hero-skill-icon"
import { useWikiContext, useWikiText } from "../../../context/wiki-context"
import type { HeroDetail } from "../../../lib/hero-api"
import type { AbilityVersion } from "../model/ability-versions"
import type { HeroTrait } from "../model/hero-trait-list"
import { AbilityFacts, AbilityTraits } from "./ability-facts"
import { AbilityLines } from "./ability-lines"
import { AbilityWords, abilityWords } from "./ability-words"
import { SkillSummary } from "./skill-summary"
import "./ability-version.css"

/** The address of a version's picture: two versions can share one. */
const pictureOf = (hero: HeroDetail, { state, skill }: AbilityVersion) =>
  (state?.assetId && hero.skillStateMedia?.[state.assetId]?.currentVersion?.url) ||
  hero.skillMedia?.[skill.skillKey]?.currentVersion?.url

// vi-only: a word matched in the conditions editors write, never shown.
const WHEN_WORD = /^(?:khi|when) (\S)/i

/**
 * One version of an ability: the picture it had and the one it turns into, why it does, and what it does then. The version
 * a fight starts with has nothing to explain, so its line on when it applies is a quiet one.
 */
export function AbilityVersionPart({
  hero,
  version,
  from,
  cooldown,
  cost,
  traits,
  summary,
  differs,
  row,
  whole,
  silent,
}: {
  hero: HeroDetail
  version: AbilityVersion
  /** The version it turns from; null for the first one. */
  from: AbilityVersion | null
  /** The facts that are this version's own; what all versions share is said once above them. */
  cooldown: string | null
  cost: { label: string; value: string } | null
  traits: readonly HeroTrait[]
  summary: string | null | undefined
  /** What sets a version with the first one's text apart, in words. */
  differs: readonly string[]
  /** One of three or more, which stand under one another. */
  row: boolean
  whole: boolean
  /** Leaves out why it changes, for a kit read whole that has said it on an ability before. */
  silent: boolean
}) {
  const { locale } = useWikiContext()
  const text = useWikiText()
  const picture = (of: AbilityVersion, className: string) => (
    <SkillIcon hero={hero} skill={of.skill} stateAssetId={of.state?.assetId} locale={locale} className={className} />
  )
  return (
    <section className="wiki-ability-version" data-row={row || undefined} aria-label={version.label}>
      <div className="wiki-ability-why">
        <header>
          {from && pictureOf(hero, from) !== pictureOf(hero, version) && (
            <>
              {picture(from, "wiki-ability-from")}
              <i aria-hidden="true">→</i>
            </>
          )}
          {picture(version, "wiki-ability-to")}
          <h4>
            {version.label}
            {version.name && <span>{version.name}</span>}
          </h4>
        </header>
        {version.when && !silent && (
          <p className="wiki-ability-when" data-start={from ? undefined : ""}>
            {from && <b>{text("Khi nào đổi:", "When it changes:")}</b>}{" "}
            <AbilityWords>
              {version.when.replace(WHEN_WORD, (_, first: string) => first.toLocaleUpperCase("vi"))}
            </AbilityWords>
          </p>
        )}
      </div>
      <div className="wiki-ability-what">
        <AbilityFacts cooldown={cooldown} cost={cost} />
        <AbilityTraits traits={traits} />
        <SkillSummary summary={summary} locale={locale} render={abilityWords} />
        {version.echo ? (
          <p className="wiki-ability-same">
            {text("Cùng nội dung, chỉ khác:", "Same text, different:")} {differs.join(", ")}
          </p>
        ) : version.lines?.length ? (
          <AbilityLines lines={version.lines} whole={whole} />
        ) : version.raw ? (
          <SkillText className="wiki-skill-prose" text={version.raw} rich={abilityWords} />
        ) : null}
      </div>
    </section>
  )
}
