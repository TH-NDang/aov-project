import { useQuery } from "@tanstack/react-query"
import { Link } from "react-router"
import { useWikiContext, useWikiText } from "../context/wiki-context"
import { badgePass } from "../lib/battle-pass"
import { passRewardsQuery, type PassReward } from "../lib/pass-rewards"
import type { SkinBadge } from "../lib/skin-api"
import "./skin-pass-level.css"

/** The season lists are the VN server's: another market numbers and fills its passes its own way. */
const PASS_MARKET = "VN"

/** The pass whose levels gave a skin, and whether the skin's tier label already names that pass. */
export interface SkinPassReward extends PassReward {
  /** The label is the pass's own (badge so-su-menh-70 for pass 70), so the level alone is left to say. */
  named: boolean
}

/** Every skin's battle pass level by skin key, when wanted and in the market the season lists are of; else undefined. */
export function usePassRewardIndex(wanted: boolean): ReadonlyMap<string, PassReward> | undefined {
  const { region } = useWikiContext()
  const shown = wanted && region === PASS_MARKET
  const { data } = useQuery({ ...passRewardsQuery(), enabled: shown })
  return shown ? data : undefined
}

/**
 * The battle pass level that gave a skin in the market being read; null for a skin no pass level gave, in another
 * market, or while the season lists load.
 */
export function useSkinPassReward(
  skin: { skinKey: string; badge?: Pick<SkinBadge, "code"> | null } | null | undefined,
): SkinPassReward | null {
  const reward = usePassRewardIndex(!!skin)?.get(skin?.skinKey ?? "")
  if (!skin || !reward) return null
  return { ...reward, named: badgePass(skin.badge?.code) === reward.pass }
}

/** A pass level in a line of text: the word and the number on a small gold plate, "Lv 20" in English. */
export function PassLevelChip({ level }: { level: number }) {
  const text = useWikiText()
  return (
    <span className="wiki-pass-level-chip">
      <small>{text("Cấp", "Lv")}</small>
      <strong>{level}</strong>
    </span>
  )
}

/**
 * The pass that gave a skin whose tier label names something else (an older pass's skin wears a limited S+ label),
 * then its level. The name is a link to the pass, or plain words inside something that is pressed as a whole, such as a card.
 */
export function SkinPassName({
  reward,
  short = false,
  link = true,
  replace,
  className,
}: {
  reward: PassReward
  /** The abbreviation the players use, for a card's narrow caption. */
  short?: boolean
  link?: boolean
  /** For a link from a viewer that holds its own history entry: the page takes the entry's place. */
  replace?: boolean
  className?: string
}) {
  const { href } = useWikiContext()
  const text = useWikiText()
  const name = short
    ? text(`SSM ${reward.pass}`, `Pass ${reward.pass}`)
    : text(`Sổ sứ mệnh ${reward.pass}`, `Battle Pass ${reward.pass}`)
  return (
    <span className={className ? `wiki-skin-pass ${className}` : "wiki-skin-pass"}>
      {link ? (
        <Link
          className="wiki-skin-pass-link"
          to={href(`/battle-pass/${reward.pass}`)}
          replace={replace}
          title={text(`Xem Sổ sứ mệnh ${reward.pass}`, `See Battle Pass ${reward.pass}`)}
        >
          {name}
        </Link>
      ) : (
        <span>{name}</span>
      )}
      <PassLevelChip level={reward.level} />
    </span>
  )
}

/**
 * What a battle pass gave a skin, for the line or row beside its tier: the level alone when the tier label already names
 * the pass, the pass and its level otherwise.
 */
export function SkinPassReward({ reward, replace }: { reward: SkinPassReward; replace?: boolean }) {
  return reward.named ? <PassLevelChip level={reward.level} /> : <SkinPassName reward={reward} replace={replace} />
}

/** The same in words, for a label read out by screen readers: "Battle Pass 70, level 20" in English. */
export function passRewardWords(reward: PassReward, text: ReturnType<typeof useWikiText>) {
  return text(`Sổ sứ mệnh ${reward.pass}, cấp ${reward.level}`, `Battle Pass ${reward.pass}, level ${reward.level}`)
}
