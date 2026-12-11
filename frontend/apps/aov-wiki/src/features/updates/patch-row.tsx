import { changeKindLabel, changeKindRank } from "@aov/ui/lib/change-kinds"
import { groupKinds, groupRows } from "@aov/ui/lib/hero-form-changes"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { useQuery } from "@tanstack/react-query"
import { Link } from "react-router"
import { ChangeKindMark } from "../../components/change-tag"
import { WikiIcon, type WikiIconName } from "../../components/wiki-icon"
import { FormFaces } from "../../components/form-faces"
import { WikiImage } from "../../components/wiki-image"
import { WikiTip } from "../../components/wiki-tip"
import { useWikiContext, useWikiText, type WikiPatch } from "../../context/wiki-context"
import { heroDetailQuery } from "../../lib/hero-api"
import { faceShares } from "../../lib/face-shares"
import { patchDayLabel } from "../../lib/patch-day-label"
import { releaseSummary } from "../../lib/patch-summary"
import { releaseDateValue, type PatchRelease } from "../../lib/updates-api"
import { useHeroForms } from "../../lib/hero-form-index"
import { TestServerTag } from "./test-server-lead"
import type { HeroFace } from "./updates-showcase"
import { usePatchTally, type ArmoryDomain } from "./use-patch-tally"
import "./patch-row.css"

/** How many faces a row shows across its kinds before it counts the rest. */
const FACES = { wide: 12, compact: 7 }

/** A patch that changed at most this many things and says nothing of its own reads as one slim line. */
const SLIM = 2

/** How a row weighs on the timeline: a season's first patch is an art card; the rest are cards or, once read, lines. */
export type RowWeight = "opener" | "regular"

const ARMORY_WORDS: Record<ArmoryDomain, { icon: WikiIconName; vi: string; en: string; single: string }> = {
  ITEM: { icon: "items", vi: "trang bị", en: "items", single: "item" },
  ENCHANTMENT: { icon: "enchantments", vi: "phù hiệu", en: "enchantments", single: "enchantment" },
  ARCANA: { icon: "arcana", vi: "bảng ngọc", en: "arcana", single: "arcana" },
  SPELL: { icon: "spells", vi: "phụ trợ", en: "talents", single: "talent" },
}

interface ClusterHero {
  kind: string
  hero?: HeroFace
  /** For a hero with forms (ADR-024), the pictures of the forms this kind of change touched, shown side by side. */
  images: (string | undefined)[]
  /** The forms this kind of change touched, for a hero with forms. */
  forms: string[]
}

/**
 * The heroes of a patch by kind of change: each kind's mark, then the faces of its heroes, each kind keeping a share of
 * the room by how many heroes it holds and counting the rest. Resting on a face names the hero and its kind.
 */
function KindClusters({ heroes, room }: { heroes: ClusterHero[]; room: number }) {
  const { locale } = useWikiContext()
  const kinds = new Map<string, ClusterHero[]>()
  for (const entry of heroes) kinds.set(entry.kind, [...(kinds.get(entry.kind) ?? []), entry])
  const ordered = [...kinds].sort(([a], [b]) => changeKindRank(a) - changeKindRank(b))
  const shares = faceShares(
    ordered.map(([, entries]) => entries.length),
    room,
  )
  return (
    <span className="wiki-updates-clusters">
      {ordered.map(([kind, entries], at) => {
        const shown = entries.slice(0, shares[at])
        return (
          <span key={kind} className="wiki-updates-cluster" data-kind={kind}>
            <WikiTip title={changeKindLabel(kind, locale)} line={String(entries.length)}>
              <span className="wiki-updates-cluster-mark">
                <ChangeKindMark kind={kind} size={18} />
                <span className="sr-only">
                  {changeKindLabel(kind, locale)}: {entries.length}
                </span>
              </span>
            </WikiTip>
            {shown.map(({ hero, images, forms }, index) =>
              hero && (hero.image || images.some(Boolean)) ? (
                <WikiTip
                  key={index}
                  title={forms.length ? `${hero.name} (${forms.join(", ")})` : hero.name}
                  line={changeKindLabel(kind, locale)}
                >
                  <span className="wiki-updates-cluster-face">
                    <FormFaces images={images.some(Boolean) ? images : [hero.image]} frameWidth={32} />
                  </span>
                </WikiTip>
              ) : (
                <span key={index} className="wiki-updates-cluster-face" aria-hidden="true">
                  {hero?.name.charAt(0) ?? "?"}
                </span>
              ),
            )}
            {entries.length > shown.length && (
              <span className="wiki-updates-cluster-more" aria-hidden="true">
                +{entries.length - shown.length}
              </span>
            )}
          </span>
        )
      })}
    </span>
  )
}

/**
 * One patch on the timeline: its day beside a node on the line, then its card. A season's first patch is an art card
 * with the splash of the hero it brought (or of its first hero) and a "Season opener" plate; a patch that changed little
 * and says nothing of its own shrinks to a slim line once its notes are read; a patch on the game's test server has a
 * dashed card with its mark (ADR-052). A card names the patch, says its summary, counts what it changed in heroes and
 * in each part of the armory, and shows its heroes grouped by kind.
 */
export function PatchRow({
  release,
  variant,
  faces,
  weight = "regular",
  testServer = false,
}: {
  release: PatchRelease
  variant?: WikiPatch
  faces: ReadonlyMap<string, HeroFace>
  weight?: RowWeight
  testServer?: boolean
}) {
  const scope = useWikiContext()
  const { href } = scope
  const text = useWikiText()
  const room = FACES[usePageLayout()]
  const tally = usePatchTally(release, testServer)
  const forms = useHeroForms()
  const zone = scope.regions.find((market) => market.code === scope.region)?.timeZone ?? "Asia/Ho_Chi_Minh"
  const released = testServer
    ? (release.testOpenedOn ?? null)
    : releaseDateValue(variant?.regionalDate, release.effectiveAt)
  const day = released ? patchDayLabel(released, zone) : null
  const year = released ? patchDayLabel(released, zone, "year") : null
  const summary = releaseSummary(release.summary).text
  // One entry per hero and kind: a hero with forms is one hero, under each kind its forms' changes took (ADR-024).
  const groups = forms.group(tally.heroes)
  const heroes = groups
    .flatMap((group) => {
      const rows = groupRows(group).map((row) => ({ row, kind: forms.kindOf(row) }))
      return groupKinds(rows.map(({ kind }) => kind)).map((kind) => {
        const touched = rows.filter((entry) => entry.kind === kind && entry.row.heroId !== group.heroId)
        // A kind shows the own faces of the forms that took it, side by side; one only the shared part took shows
        // every form's. The hero's own face is one form's, so a hero with forms never shows it.
        const images = group.hasForms
          ? forms
              .formLooks(
                group.heroId,
                touched.map(({ row }) => row.heroId),
              )
              .map((look) => look.image)
          : []
        const only = touched.length === 1 ? faces.get(touched[0].row.heroId ?? "") : undefined
        const hero = faces.get(group.heroId)
        return {
          kind,
          heroId: group.heroId,
          // The opener's art: the form that came out, when one did.
          artId: touched.length === 1 ? (touched[0].row.heroId ?? group.heroId) : group.heroId,
          hero: hero && only ? { ...only, name: hero.name } : (hero ?? only),
          images,
          forms: touched.flatMap(({ row }) => forms.labelOf(row)?.label ?? []),
        }
      })
    })
    .sort((a, b) => changeKindRank(a.kind) - changeKindRank(b.kind))
  // The opener's art: the hero it brought, else the first hero it changed.
  const spotlight = heroes.find((entry) => entry.kind === "RELEASE" || entry.kind === "NEW_FORM") ?? heroes[0]
  const art = useQuery({
    ...heroDetailQuery(spotlight?.artId ?? "", { region: scope.region, locale: scope.locale }),
    enabled: weight === "opener" && !!spotlight?.artId,
  })
  const splash = art.data?.media.SPLASH?.currentVersion?.url
  const changed = groups.length + tally.counts.reduce((total, { count }) => total + count, 0)
  const shape =
    weight === "opener"
      ? "opener"
      : !testServer && !tally.pending && !tally.failed && !summary && changed > 0 && changed <= SLIM
        ? "slim"
        : "regular"
  const words = [
    groups.length > 0 && {
      key: "HERO",
      icon: "hero" as const,
      label: text(`${groups.length} tướng`, groups.length === 1 ? "1 hero" : `${groups.length} heroes`),
    },
    ...tally.counts.map(({ domain, count }) => ({
      key: domain,
      icon: ARMORY_WORDS[domain].icon,
      label: text(
        `${count} ${ARMORY_WORDS[domain].vi}`,
        `${count} ${count === 1 ? ARMORY_WORDS[domain].single : ARMORY_WORDS[domain].en}`,
      ),
    })),
  ].filter((word) => word !== false)

  return (
    <li
      className="wiki-updates-entry"
      data-shape={shape}
      data-current={variant?.isCurrent || undefined}
      data-test={testServer || undefined}
    >
      <span className="wiki-updates-when">
        {day ? (
          <>
            <span className="wiki-updates-day">{day}</span>
            <span className="wiki-updates-year">{testServer ? text("thử nghiệm", "on test") : year}</span>
          </>
        ) : (
          <span className="wiki-updates-day">{testServer ? text("Thử nghiệm", "Test") : release.code}</span>
        )}
      </span>
      <span className="wiki-updates-node" aria-hidden="true" />
      <Link
        to={href(testServer ? "/updates/test-server" : `/updates/${release.code}`)}
        className="wiki-updates-card"
        aria-busy={tally.pending || undefined}
      >
        {shape === "opener" && (
          <span className="wiki-updates-card-art" aria-hidden="true">
            {splash && <WikiImage className="wiki-updates-card-splash" frameWidth={768} src={splash} alt="" />}
          </span>
        )}
        <span className="wiki-updates-card-text">
          {shape === "opener" && <span className="wiki-updates-opener">{text("Mở mùa", "Season opener")}</span>}
          {testServer && <TestServerTag />}
          <span className="wiki-updates-title">
            <strong>{release.title || release.code}</strong>
            {variant?.isCurrent && <span className="wiki-updates-current">{text("Đang áp dụng", "Current")}</span>}
          </span>
          {summary && shape !== "slim" && <span className="wiki-updates-brief">{summary}</span>}
          {tally.failed && (
            <span className="wiki-updates-brief">
              {text("Chưa tải được tóm tắt thay đổi.", "The summary of changes could not be loaded.")}
            </span>
          )}
        </span>
        {(words.length > 0 || heroes.length > 0) && (
          <span className="wiki-updates-foot">
            {shape !== "slim" && (
              <span className="wiki-updates-words">
                {words.map((word) => (
                  <span key={word.key} className="wiki-updates-word">
                    <WikiIcon name={word.icon} size={16} />
                    {word.label}
                  </span>
                ))}
              </span>
            )}
            {heroes.length > 0 && <KindClusters heroes={heroes} room={room} />}
            {shape === "slim" && tally.counts.length > 0 && (
              <span className="wiki-updates-words">
                {words.slice(heroes.length ? 1 : 0).map((word) => (
                  <span key={word.key} className="wiki-updates-word">
                    <WikiIcon name={word.icon} size={16} />
                    {word.label}
                  </span>
                ))}
              </span>
            )}
          </span>
        )}
      </Link>
    </li>
  )
}
