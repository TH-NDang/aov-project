import { useState, type ReactNode } from "react"
import {
  PartChoice,
  PictureShare,
  PictureShareSheet,
  ShareWords,
  SKIN_WIDTH,
  SkinChoice,
  toggled,
  useRested,
} from "@aov/ui/components/picture-share"
import { wikiPrefix } from "@aov/ui/lib/wiki-routes"
import { previewSource } from "../../../components/skin-artwork"
import { WikiImage } from "../../../components/wiki-image"
import { WikiTip } from "../../../components/wiki-tip"
import { useWikiContext, useWikiText } from "../../../context/wiki-context"
import { buildHref, type BuildQuery } from "../../../lib/build-address"
import {
  BUILD_NAME_LENGTH,
  BUILD_NOTE_LENGTH,
  keptNames,
  namedParts,
  type BuildLook,
  type LookPart,
  type NamedPart,
} from "../../../lib/build-look"
import type { HeroListItem } from "../../../lib/hero-api"
import { patchDay } from "../../../lib/history-days"
import { cardLocale } from "../../../lib/share-cards"
import { readPageBuild } from "./page-build"
import { NO_HERO, sharedBuildMeta, sharedBuildPicture, type SharedBuild } from "./shared-build"
import type { BuildCatalog } from "./use-build-catalog"
import { useBuildSkins } from "./use-build-skins"

const PARTS: readonly { part: LookPart; name: readonly [string, string]; has: (build: SharedBuild) => boolean }[] = [
  { part: "set", name: ["Phù hiệu", "Enchantments"], has: (build) => build.enchantments.some(Boolean) },
  { part: "spell", name: ["Phụ trợ", "Talent"], has: (build) => !!build.spell },
  { part: "slots", name: ["Ngọc", "Arcana"], has: (build) => build.arcana.length > 0 },
  { part: "stats", name: ["Chỉ số", "Stats"], has: (build) => !!build.hero },
]

const ITEMS = { part: "items", name: ["Trang bị", "Items"] } as const

/** How long the words rest before the picture is drawn with them. */
const TYPED_MS = 450

export interface BuildShareSource {
  hero: HeroListItem | undefined
  heroes: readonly HeroListItem[]
  query: BuildQuery
  catalog: BuildCatalog
  /** How the build is shown to others; it stays while the reader goes on with the build. */
  look: BuildLook
  onLook: (look: BuildLook) => void
}

/**
 * What shares a build: the picture its link will show, live as the hero's skin, the build's name and note and the parts to
 * show are chosen, then the ways to pass it on. The children hold the button that opens it; on a phone it is a bottom sheet.
 */
export function BuildShare({ children, ...source }: BuildShareSource & { children: ReactNode }) {
  const text = useWikiText()
  return (
    <PictureShare title={text("Chia sẻ build", "Share the build")} sheet={() => <ShareSheet {...source} />}>
      {children}
    </PictureShare>
  )
}

function ShareSheet({ hero, heroes, query, catalog, look, onLook }: BuildShareSource) {
  const { locale, link, shownPatch } = useWikiContext()
  const text = useWikiText()
  const [tall, setTall] = useState(false)
  // The link keeps the names of the wide picture, the one it shows; those of the tall one are the sheet's own.
  const [tallNames, setTallNames] = useState<BuildLook["names"]>(null)
  const { skins, pending } = useBuildSkins(hero, heroes, true)
  const drawnName = useRested(look.name, TYPED_MS)
  const drawnNote = useRested(look.note, TYPED_MS)
  // A build passed on as it came keeps the version it was made on.
  const day = look.day ?? patchDay(shownPatch, shownPatch?.code)
  const build = readPageBuild(query, catalog, hero, locale, { look: { ...look, day }, skins })
  if (!build) return null

  const address = new URL(link(buildHref(hero?.code, build.query, build.look)), window.location.origin).href
  const names = tall ? tallNames : look.names
  const drawn = { ...build, look: { ...build.look!, names, name: drawnName, note: drawnNote } }

  const offered = PARTS.filter(({ has }) => has(build))
  const toggle = (part: LookPart) => onLook({ ...look, parts: toggled(look.parts, part) })
  const nameable = build.items.some(Boolean) ? [ITEMS, ...offered] : offered
  const named = namedParts({ names }, tall)
  const toggleName = (part: NamedPart) => {
    const kept = keptNames(toggled(named, part), tall)
    if (tall) setTallNames(kept)
    else onLook({ ...look, names: kept })
  }

  return (
    <PictureShareSheet
      tall={tall}
      onTall={setTall}
      picture={sharedBuildPicture(drawn, wikiPrefix(cardLocale(locale)), tall)}
      alt={text("Ảnh của build", "The build's picture")}
      file={`build-${hero?.code ?? NO_HERO}`}
      link={{ url: address, title: sharedBuildMeta(build, locale).heading }}
      Tip={WikiTip}
    >
      {hero && (pending || skins.length > 0) && (
        <SkinChoice
          // The hero as the hero list shows it, then every skin of theirs, in the order of the hero's page.
          options={[
            { key: null, name: text("Mặc định", "Default"), src: hero.portrait?.currentVersion?.url },
            ...skins.map((skin) => ({
              key: skin.skinKey,
              name: skin.name,
              src: skin.portrait?.currentVersion?.url ?? previewSource(skin),
            })),
          ]}
          chosen={build.look!.skin}
          onChoose={(skin) => onLook({ ...look, skin })}
          picture={(src) => <WikiImage src={src} frameWidth={SKIN_WIDTH} alt="" />}
        />
      )}
      <ShareWords
        label={text("Tên build", "Build name")}
        value={look.name}
        most={BUILD_NAME_LENGTH}
        placeholder={text("Ví dụ: Chí mạng cuối trận", "Such as: Late game crit")}
        onChange={(name) => onLook({ ...look, name })}
      />
      <ShareWords
        label={text("Ghi chú", "Note")}
        value={look.note}
        most={BUILD_NOTE_LENGTH}
        placeholder={text("Ví dụ: Giữ Tốc biến để thoát", "Such as: Keep Flicker to escape")}
        onChange={(note) => onLook({ ...look, note })}
      />
      <PartChoice
        legend={text("Hiện trên ảnh", "On the picture")}
        parts={offered}
        chosen={look.parts}
        onToggle={toggle}
      />
      <PartChoice
        legend={text("Kèm tên", "With names")}
        parts={nameable}
        chosen={named}
        has={(part) => part === "items" || look.parts.includes(part)}
        onToggle={toggleName}
      />
    </PictureShareSheet>
  )
}
