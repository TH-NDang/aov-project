import { SkillText } from "@aov/ui/components/skill-text"
import { heroForms, levelTable, type KitEntry } from "@aov/ui/lib/skill-variants"
import { FeedbackDialog } from "../../../components/feedback-dialog"
import { useWikiContext, useWikiText } from "../../../context/wiki-context"
import type { HeroDetail, PublicSkill } from "../../../lib/hero-api"
import { cooldownOf, costOf, rankTable } from "../model/ability-numbers"
import { abilityVersions, type AbilityVersion } from "../model/ability-versions"
import type { HeroTrait } from "../model/hero-trait-list"
import { AbilityFacts, AbilityTraits } from "./ability-facts"
import { AbilityLines } from "./ability-lines"
import { AbilityRanks } from "./ability-ranks"
import { AbilityVersionPart } from "./ability-version"
import { abilityWords } from "./ability-words"
import { skillLabel } from "./skill-slot-label"
import { SkillSummary, hasSkillSummary } from "./skill-summary"
import "./ability-reading.css"

type Say = ReturnType<typeof useWikiText>

/** What stands for all versions of an ability at once. */
function together({ kind, skills }: KitEntry<PublicSkill>, text: Say) {
  if (kind === "FORM") return skills.length > 2 ? text("Mọi dạng", "All forms") : text("Cả hai dạng", "Both forms")
  if (kind === "RECAST") return skills.length > 2 ? text("Mọi lần", "Every cast") : text("Cả hai lần", "Both casts")
  return skills.length > 2 ? text("Tất cả", "All") : text("Cả hai", "Both")
}

const agree = <T,>(values: readonly T[]) => values.every((value) => JSON.stringify(value) === JSON.stringify(values[0]))

/**
 * One ability written out: what holds for all its versions once at its head, then the versions side by side, each with what
 * is its own, then their numbers in one table (owner, 29/12/2026). An ability with a single version reads as its text
 * over its numbers.
 *
 * On a wide page the heads of all abilities share one height (`AbilityPanel`), so the text starts at the same place whatever
 * ability is chosen.
 */
export function AbilityReading({
  hero,
  entry,
  kit,
  traits,
  reduction,
  whole,
}: {
  hero: HeroDetail
  entry: KitEntry<PublicSkill>
  kit: readonly KitEntry<PublicSkill>[]
  traits: readonly HeroTrait[]
  reduction: number
  /** The whole kit written out has no tabs above it, so every ability carries its slot. */
  whole: boolean
}) {
  const { locale } = useWikiContext()
  const text = useWikiText()
  const { skills } = entry
  const lead = skills[0]!
  const many = skills.length > 1
  const read = abilityVersions(entry, kit, locale)
  const { intro, versions, oneName, oneText } = read
  const cooldowns = skills.map((skill) => cooldownOf(skill, reduction))
  const costs = skills.map((skill) => costOf(skill, locale))
  const cooldown = agree(cooldowns) ? cooldowns[0]! : null
  const cost = agree(costs) ? costs[0]! : null
  const traitsOf = (skill: PublicSkill) => traits.filter((trait) => trait.skillKeys.includes(skill.skillKey))
  const shared = traitsOf(lead).filter((trait) => skills.every((skill) => trait.skillKeys.includes(skill.skillKey)))
  const table = rankTable(skills, reduction, read)
  const slot = skillLabel(lead, locale)
  const name = oneName ? lead.name : skills.map((skill) => skill.name).join(" / ")
  // One text for every version is written once, unless a state has words of its own.
  const parts = versions.length > 1 && !(oneText && versions.every((version) => !version.state))
  const said = parts ? intro : versions[0]!.lines
  const figures = table.columns.length > 0 && table.shared.length + table.own.length > 0
  // A kit read whole says how the hero takes a form on the first ability that has one.
  const told = whole && entry.kind === "FORM" && entry !== kit.find((other) => other.kind === "FORM")
  const originOf = (version: AbilityVersion) => {
    if (version === versions[0]) return null
    return version.state ? (versions.find((other) => other.skill === version.skill) ?? null) : versions[0]!
  }

  const versionPart = (version: AbilityVersion) => {
    const own = version.state ? -1 : skills.indexOf(version.skill)
    const ownCooldown = own >= 0 && !agree(cooldowns) ? cooldowns[own]! : null
    const ownCost = own >= 0 && !agree(costs) ? costs[own]! : null
    // A record's summary stands on the first version made from it, or over them all when they share an introduction.
    const summarized = !intro && versions.find((other) => other.skill === version.skill) === version
    const ranks = table.own.some((row) => row.of.includes(version.label))
    const differs = [
      ownCooldown && text("hồi chiêu", "cooldown"),
      ownCost && ownCost.label.toLocaleLowerCase(),
      ranks && text("số theo cấp", "figures by level"),
    ].filter((word) => !!word) as string[]
    return (
      <AbilityVersionPart
        key={version.key}
        hero={hero}
        version={version}
        from={originOf(version)}
        cooldown={ownCooldown}
        cost={ownCost}
        traits={version.state ? [] : traitsOf(version.skill).filter((trait) => !shared.includes(trait))}
        summary={summarized ? version.skill.summary : null}
        differs={differs.length ? differs : [text("ảnh", "picture")]}
        row={versions.length > 2}
        whole={whole}
        silent={told && !version.state}
      />
    )
  }

  return (
    <article className="wiki-ability" data-parts={parts || undefined} aria-label={lead.name ?? slot}>
      <header className="wiki-ability-head">
        <span className="wiki-ability-edit">
          <FeedbackDialog
            place="corner"
            target={[hero.content.profile?.name ?? hero.code, slot, name]}
            identity={`${hero.code}/${lead.skillKey}`}
            revision={hero.revisionId}
            fields={skills.flatMap((skill) => {
              const of = many ? ` (${versions.find((version) => version.skill === skill)!.label})` : ""
              return [
                { label: text("Mô tả chiêu", "Ability description") + of, value: skill.description ?? "" },
                ...(hasSkillSummary(skill.summary)
                  ? [{ label: text("Tóm tắt chiêu", "Ability summary") + of, value: skill.summary }]
                  : []),
                { label: text("Tên kỹ năng", "Ability name") + of, value: skill.name ?? "" },
                ...levelTable(skill).rows.map((row) => ({ label: row.label + of, value: row.values.join(" / ") })),
              ]
            })}
          />
        </span>
        <h3 className={oneName || whole ? undefined : "sr-only"}>
          {whole && <small>{slot}</small>}
          {(oneName || !whole) && name}
        </h3>
        {many && (cooldown || cost || shared.length > 0) && (
          <b className="wiki-ability-together">{together(entry, text)}</b>
        )}
        <AbilityFacts cooldown={cooldown} cost={cost} />
        {!many && heroForms(kit).length > 1 && (
          <span className="wiki-ability-steady">{text("Không đổi theo dạng", "The same in every form")}</span>
        )}
        {shared.length > 0 && (
          <div className="wiki-ability-aside">
            <AbilityTraits traits={shared} />
          </div>
        )}
      </header>
      <div className="wiki-ability-body">
        {(!parts || intro) && (
          <div className="wiki-ability-text">
            <SkillSummary
              summary={lead.summary}
              locale={locale}
              render={abilityWords}
              labelDescription={!!lead.description}
            />
            {said?.length ? (
              <AbilityLines lines={said} whole={whole} />
            ) : lead.description ? (
              <SkillText className="wiki-skill-prose" text={lead.description} kind={lead.kind} rich={abilityWords} />
            ) : (
              <p>{text("Chưa có mô tả được công bố.", "No description has been published.")}</p>
            )}
          </div>
        )}
        {parts && (
          <div className="wiki-ability-versions" data-count={versions.length}>
            {versions.map(versionPart)}
          </div>
        )}
        {figures && (
          <AbilityRanks
            columns={table.columns}
            groups={
              many
                ? [
                    {
                      title: table.own.length ? together(entry, text) : text("Như nhau", "The same"),
                      rows: table.shared,
                    },
                    { title: table.shared.length ? text("Khác nhau", "Different") : null, rows: table.own },
                  ]
                : [
                    { title: null, rows: table.shared },
                    { title: null, rows: table.own },
                  ]
            }
          />
        )}
      </div>
    </article>
  )
}
