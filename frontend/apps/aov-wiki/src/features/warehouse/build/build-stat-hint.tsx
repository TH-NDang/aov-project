import { heroStatTerm } from "@aov/ui/lib/hero-stat-terms"
import { referenceInputPlainText } from "@aov/ui/lib/reference-input-dom"
import { WikiIcon } from "../../../components/wiki-icon"
import { WikiTip } from "../../../components/wiki-tip"
import { useWikiContext, useWikiText } from "../../../context/wiki-context"
import { firstSentence } from "../../../lib/first-sentence"
import { useWikiReferences } from "../../../lib/use-wiki-references"
import { statAmount, type LoadoutStat } from "./loadout-stats"

/** The stats only items give, by their code in the shared stat list, as the glossary's stats name them. */
const EXTRA_STATS: Readonly<Record<string, string>> = {
  tenacity: "TENACITY",
  "attack-range": "ATTACK_RANGE_TYPE",
  "health-regen-per-five-seconds": "HP_REGEN",
  "mana-regen-per-five-seconds": "RESOURCE_REGEN",
}

/** What a stat without a term in the glossary does. */
const OWN_WORDS: Readonly<Record<string, readonly [string, string]>> = {
  "adaptive-attack": [
    "Mỗi điểm thành 1 Công vật lý hoặc 2 Công phép, tùy tướng.",
    "Each point turns into 1 Attack Damage or 2 Ability Power, by the hero.",
  ],
}

/** What the second figure of a stat says: "441 | 42.3%", "85 | 20%". */
const SECOND_FIGURE: Readonly<Record<string, readonly [string, string]>> = {
  ARMOR: ["Số % là phần sát thương vật lý chặn được.", "The % is the share of physical damage blocked."],
  MAGIC_DEFENSE: ["Số % là phần sát thương phép chặn được.", "The % is the share of magic damage blocked."],
  ARMOR_PIERCE: ["Số đầu tính bằng điểm, số sau là % giáp.", "Points first, then the % of armor."],
  MAGIC_PIERCE: ["Số đầu tính bằng điểm, số sau là % giáp phép.", "Points first, then the % of magic defense."],
}

/** The words of the card, read from the glossary only once it opens: the term's first sentence, which says what it is. */
function StatHintText({ stat }: { stat: LoadoutStat }) {
  const scope = useWikiContext()
  const text = useWikiText()
  const references = useWikiReferences(scope)
  const term = heroStatTerm(EXTRA_STATS[stat.key] ?? stat.key)
  const entry = references.data?.entities.find((entity) => entity.kind === "term" && entity.id === term)
  const description = entry?.translations.find((translation) => translation.locale === scope.locale)?.description
  const own = OWN_WORDS[stat.key]
  const second = SECOND_FIGURE[stat.key]
  return (
    <span className="wiki-build-stat-hint-text">
      {description && <span>{firstSentence(referenceInputPlainText(description))}</span>}
      {own && <span>{text(...own)}</span>}
      {second && stat.percent !== null && <span>{text(...second)}</span>}
      {stat.limit !== null ? (
        <b>
          {text(
            `Giới hạn ${statAmount(stat.limit, stat.inPercent)}, phần vượt không có tác dụng.`,
            `Limit ${statAmount(stat.limit, stat.inPercent)}, anything past it does nothing.`,
          )}
        </b>
      ) : (
        <span>{text("Chưa ghi nhận giới hạn.", "No limit on record.")}</span>
      )}
    </span>
  )
}

/** The "i" beside a stat's name: what the stat does in a sentence, and the most it reaches in a match. */
export function StatHint({ stat }: { stat: LoadoutStat }) {
  const text = useWikiText()
  const name = text(stat.vi, stat.en)
  return (
    <WikiTip press title={name} line={<StatHintText stat={stat} />}>
      <button type="button" className="wiki-build-stat-hint" aria-label={text(`${name} là gì`, `About ${name}`)}>
        <WikiIcon name="info" size={14} />
      </button>
    </WikiTip>
  )
}
