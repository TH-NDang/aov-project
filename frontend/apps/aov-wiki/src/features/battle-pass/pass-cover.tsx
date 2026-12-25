import { WikiImage } from "../../components/wiki-image"
import { passShowcase, type BattlePass } from "../../lib/battle-pass"
import type { SkinEntry } from "../../lib/skin-api"
import type { PeekHero } from "./prize-peek"
import "./pass-cover.css"

/** At most this many pictures make a cover. */
const COVER_PICTURES = 3

/** One slice of a cover: a skin's portrait, or a hero's when a hero leads the pass, and whose it is. */
export interface CoverPicture {
  key: string
  url: string
  heroName: string
  face?: string
}

/** The pictures that stand for a pass, its most valuable prize first (`passShowcase`). */
export function coverPictures(pass: BattlePass<SkinEntry>, heroes: Map<string, PeekHero>): CoverPicture[] {
  const pictures = passShowcase(pass).flatMap((prize): CoverPicture[] => {
    if (prize.kind === "hero") {
      const hero = heroes.get(prize.heroCode)?.hero
      const url = hero?.portrait?.currentVersion?.url
      return hero && url ? [{ key: hero.code, url, heroName: hero.name, face: hero.head?.currentVersion?.url }] : []
    }
    const { skin } = prize
    const url = skin.portrait?.currentVersion?.url ?? skin.head?.currentVersion?.url
    return url ? [{ key: skin.skinKey, url, heroName: skin.heroName, face: skin.heroHead?.currentVersion?.url }] : []
  })
  return pictures.slice(0, COVER_PICTURES)
}

/**
 * A pass in pictures: leaning slices side by side, the most valuable prize first and widest, each with its hero's face
 * and name at its foot. A slice too narrow for the name keeps the face alone. It fills the frame it is put in, and the
 * words beside it say the same, so readers of the screen skip it.
 */
export function PassCover({ pictures, frameWidth }: { pictures: readonly CoverPicture[]; frameWidth: number }) {
  return (
    <span className="wiki-pass-cover" aria-hidden="true">
      {pictures.map(({ key, url, heroName, face }) => (
        <span key={key} className="wiki-pass-slice">
          <WikiImage
            className="wiki-pass-slice-art"
            frameWidth={frameWidth}
            src={url}
            alt=""
            loading="lazy"
            decoding="async"
          />
          <span className="wiki-pass-slice-hero">
            {face && (
              <WikiImage
                className="wiki-pass-slice-face"
                frameWidth={24}
                src={face}
                alt=""
                loading="lazy"
                placeholder={false}
              />
            )}
            <span className="wiki-pass-slice-name">{heroName}</span>
          </span>
        </span>
      ))}
    </span>
  )
}
