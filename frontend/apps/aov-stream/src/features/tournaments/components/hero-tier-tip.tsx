import { HeroTierMark } from "@aov/ui/components/hero-tier-mark"
import { DRAFT_TIER_WORDS, type TierReading } from "@aov/ui/lib/hero-tier"
import { useStreamLocale } from "../../../components/stream-locale"
import { Tip } from "../../../components/stream-tip"
import { tierReason, tierRule } from "../../../lib/hero-tiers"

/** The tier of one hero as its plate; pointed at, what the tier says and what the hero's wins did to it. */
export function HeroTierTip({ reading, size }: { reading: TierReading; size?: number }) {
  const { text } = useStreamLocale()
  const { tier } = reading
  return (
    <Tip label={text(...DRAFT_TIER_WORDS[tier])} line={tierReason(reading, text) ?? tierRule(tier, text)}>
      <HeroTierMark tier={tier} size={size} tabIndex={0} />
    </Tip>
  )
}
