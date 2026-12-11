import { keepFormsTogether } from "@aov/ui/lib/hero-form-changes"
import { changeKindLabel, changeKindRank, countChangeKinds } from "@aov/ui/lib/change-kinds"
import { LocalTime } from "@aov/ui/components/local-time"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { useQueries } from "@tanstack/react-query"
import type { CSSProperties } from "react"
import { Link } from "react-router"
import { CatalogShowcase } from "../../components/catalog-showcase"
import { ChangeKindMark } from "../../components/change-tag"
import { WikiIcon } from "../../components/wiki-icon"
import { useWikiContext, useWikiText, type WikiPatch } from "../../context/wiki-context"
import { patchDayLabel } from "../../lib/patch-day-label"
import { sizedImageSources } from "../../lib/sized-image"
import { patchChangesQuery, releaseDateValue, type PatchChangeRow, type PatchRelease } from "../../lib/updates-api"
import { useHeroForms } from "../../lib/hero-form-index"
import "./updates-showcase.css"

/** How many heroes of the update stand in the scene. */
const CAST = { wide: 6, compact: 5 }

/** Where each card starts below the banner's top, in a pattern that repeats along the row. */
const DROPS = [18, 0, 30, 8, 24, 2, 14]

export interface HeroFace {
  name: string
  /** The round head picture. */
  image?: string
  /** The tall card picture, for the heroes standing in the head of the list. */
  portrait?: string
}

/** A hero that is a form of another hero names its holder, whose picture stands in when the form has none listed. */
export type HeroRow = PatchChangeRow & { holderId?: string }

interface CastHero extends HeroFace {
  key: string
  kind: string
  holder?: string
  formOrder: number
}

/**
 * The head of the patch notes, a spotlight on the update in force (the newest one when none is marked): its heroes
 * stand as tall cards across the banner, set at different heights and fading into mist at their feet, each with its
 * kind's mark, the strongest changes first. Under the title a framed card names the update, its state and season, its
 * day and how many heroes it changed by kind, and opens it. It reads the same notes as the update's row below, so it
 * costs no request of its own; while they load the card has its name and day only. A patch on the game's test server
 * (ADR-052) gets a dashed pill in the banner's corner that opens its page.
 */
export function UpdatesShowcase({
  releases,
  variants,
  faces,
  testServer,
}: {
  /** Newest first, as the list below shows them. */
  releases: readonly PatchRelease[]
  variants: ReadonlyMap<string, WikiPatch>
  faces: ReadonlyMap<string, HeroFace>
  /** The newest patch on the game's test server, when there is one. */
  testServer?: PatchRelease
}) {
  const text = useWikiText()
  const scope = useWikiContext()
  const { locale } = scope
  const layout = usePageLayout()
  const forms = useHeroForms()
  const zone = scope.regions.find((market) => market.code === scope.region)?.timeZone
  const release = releases.find((entry) => variants.get(entry.variantId)?.isCurrent) ?? releases[0]
  // A list of one, or none while the updates load, so the hook is always called.
  const [notes] = useQueries({
    queries: (release ? [release] : []).map((entry) => patchChangesQuery(scope, entry, "HERO")),
  })
  const rows: HeroRow[] = notes?.data ?? []
  const variant = release && variants.get(release.variantId)
  const day = release ? releaseDateValue(variant?.regionalDate, release.effectiveAt) : null
  const season = scope.options?.seasons.find((entry) => entry.id === variant?.seasonId)?.displayName
  const standing = rows
    .flatMap((row): CastHero[] => {
      const face = faces.get(row.heroId ?? "") ?? faces.get(row.holderId ?? "")
      const kind = forms.kindOf(row)
      const place = { holder: forms.holderIdOf(row), formOrder: forms.formOrderOf(row) }
      return face && (face.portrait || face.image) ? [{ ...face, ...place, key: row.heroId ?? face.name, kind }] : []
    })
    .sort((a, b) => changeKindRank(a.kind) - changeKindRank(b.kind))
  // A hero's forms stand next to each other, where the first of them stands (ADR-024).
  const cast = keepFormsTogether(
    standing,
    (hero) => hero.holder,
    (hero) => hero.formOrder,
  ).slice(0, CAST[layout])
  const tally = countChangeKinds(rows.map((row) => forms.kindOf(row)))
  const count = releases.length
  return (
    <CatalogShowcase
      title={text("Ghi chú cập nhật", "Patch notes")}
      count={count ? text(`${count} bản cập nhật`, count === 1 ? "1 update" : `${count} updates`) : undefined}
      wide={layout === "wide"}
      align="middle"
      tall
      corner={
        testServer && (
          <Link
            to={scope.href("/updates/test-server")}
            className="wiki-updates-test-pill"
            aria-label={`${text("Máy chủ thử nghiệm", "Test server")}: ${testServer.title || testServer.code}`}
          >
            <WikiIcon name="flask" size={14} />
            {text("Thử nghiệm", "Test server")}
          </Link>
        )
      }
      scene={cast.length > 0 && <Cast heroes={cast} />}
    >
      {release && (
        <Link to={scope.href(`/updates/${release.code}`)} className="wiki-updates-spot">
          <span className="wiki-updates-spot-flag" data-current={variant?.isCurrent || undefined}>
            {variant?.isCurrent ? text("Đang áp dụng", "Current") : text("Mới nhất", "Latest")}
            {season && <span className="wiki-updates-spot-season">{season}</span>}
          </span>
          <strong className="wiki-updates-spot-name">{release.title || release.code}</strong>
          <LocalTime
            className="wiki-updates-spot-day"
            value={day}
            sourceTimeZone={zone}
            label={(shown) =>
              day ? `${patchDayLabel(day, shown)}/${patchDayLabel(day, shown, "year")}` : release.code
            }
            fallback={<span className="wiki-updates-spot-day">{release.code}</span>}
          />
          {tally.length > 0 && (
            <span
              className="wiki-updates-spot-tally"
              aria-label={tally.map(({ kind, count }) => `${count} ${changeKindLabel(kind, locale)}`).join(", ")}
            >
              <b aria-hidden="true">
                {text(`${rows.length} tướng`, rows.length === 1 ? "1 hero" : `${rows.length} heroes`)}
              </b>
              {tally.map(({ kind, count }) => (
                <span key={kind} className="wiki-updates-spot-kind" aria-hidden="true">
                  <ChangeKindMark kind={kind} size={20} />
                  {count}
                </span>
              ))}
            </span>
          )}
          <span className="wiki-updates-spot-open">
            {text("Xem chi tiết", "Read the notes")}
            <WikiIcon name="chevronRight" size={16} />
          </span>
        </Link>
      )}
    </CatalogShowcase>
  )
}

/** The heroes of the update standing side by side, fading into mist at their feet. */
function Cast({ heroes }: { heroes: CastHero[] }) {
  return (
    <div className="wiki-updates-spot-cast" data-few={heroes.length < 4 || undefined}>
      {heroes.map((hero, index) => (
        <span
          key={hero.key}
          className="wiki-updates-spot-card"
          style={{ "--drop": `${DROPS[index % DROPS.length]}px`, "--order": index } as CSSProperties}
        >
          <img
            {...sizedImageSources((hero.portrait ?? hero.image)!, 128)}
            alt=""
            loading="eager"
            decoding="async"
            data-head={!hero.portrait || undefined}
          />
          <span className="wiki-updates-spot-card-mark">
            <ChangeKindMark kind={hero.kind} size={22} />
          </span>
        </span>
      ))}
    </div>
  )
}
