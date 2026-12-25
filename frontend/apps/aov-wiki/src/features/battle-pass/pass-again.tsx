import { useState } from "react"
import { ViewSwitch } from "../../components/view-switch"
import type { HeroFace } from "../../components/official-videos/use-hero-faces"
import { useWikiText } from "../../context/wiki-context"
import type { PassAgain } from "../../lib/battle-pass"
import type { SkinEntry } from "../../lib/skin-api"
import { PassRail } from "./pass-rail"
import type { PeekHero } from "./prize-peek"
import { RewardCard } from "./reward-card"
import "./pass-again.css"

/**
 * What a pass that only offered earlier passes' skins again gave: at each level one skin to pick among those the passes
 * gave at that level. The highest level, the one a pass is bought for, is shown first; each card names the pass its skin
 * came from.
 */
export function PassAgainRewards({
  again,
  heroes,
  peeks,
  onOpenSkin,
}: {
  again: PassAgain<SkinEntry>
  heroes: Map<string, HeroFace>
  peeks: Map<string, PeekHero>
  onOpenSkin: (skin: SkinEntry, row: readonly SkinEntry[]) => void
}) {
  const text = useWikiText()
  const [level, setLevel] = useState(again.levels[0]?.level)
  const shown = again.levels.find((row) => row.level === level)
  if (!shown) return null
  const row = shown.skins.map(({ skin }) => skin)
  return (
    <section className="wiki-pass-again" aria-labelledby="wiki-pass-again-title">
      <header>
        <h3 id="wiki-pass-again-title">{text("Chọn lại 1 trang phục", "Pick 1 past skin")}</h3>
        <ViewSwitch
          label={text("Cấp nhận", "Level")}
          options={again.levels.map((entry) => ({
            value: String(entry.level),
            label: text(`Cấp ${entry.level}`, `Lv ${entry.level}`),
          }))}
          value={String(shown.level)}
          onChange={(value) => setLevel(Number(value))}
        />
      </header>
      {/* A new level starts its row from the beginning. */}
      <PassRail key={shown.level} className="wiki-pass-reward-row" count={shown.skins.length}>
        {shown.skins.map(({ pass, skin }) => (
          <li key={skin.skinKey}>
            <RewardCard
              reward={{ level: shown.level, from: pass, prize: { kind: "skin", skin } }}
              heroes={heroes}
              peeks={peeks}
              onOpen={(picked) => onOpenSkin(picked, row)}
            />
          </li>
        ))}
      </PassRail>
    </section>
  )
}
