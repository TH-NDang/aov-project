import { resizedImageUrl } from "../../../lib/sized-image"
import { localeText } from "@aov/ui/lib/locale-text"
import { useEffect, useState, type CSSProperties } from "react"
import { Link, Navigate, useLocation, useParams, useSearchParams } from "react-router"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { HeroDetailLayout } from "../../../layout/wiki-library-layout"
import { prerenderedHeroId } from "../../../lib/prerendered-page"
import {
  hasPublishedBuild,
  heroBuildsQuery,
  heroCatalogQuery,
  heroDetailQuery,
  type HeroListForm,
  type HeroListItem,
} from "../../../lib/hero-api"
import { HeroFormSwitch } from "../components/hero-form-switch"
import {
  currentScope,
  formLabelRole,
  heroAtPatch,
  heroWithForm,
  resolveHeroRoute,
  selectedForm,
} from "../../../lib/hero-forms"
import { heroAppearance } from "../model/hero-appearance"
import { HeroHandbook, HeroStage } from "../components/hero-handbook"
import { HeroVideoShortcuts } from "../components/hero-video-hub"
import { HeroPriceTag } from "../../../components/hero-shop"
import { HERO_POSITIONS, HERO_ROLES, localizedHeroOptions } from "../../../lib/hero-classifications"
import { HeroGlyph } from "../../../components/hero-glyph"
import { HeroQuickSwitch, type HeroSwitchLook } from "../../../components/hero-quick-switch"
import { HeroDetailLoading } from "../components/hero-loading"
import { HeroLaterObservationNote } from "../components/hero-later-observation"
import { HeroSkillTextNote } from "../components/hero-skill-text-note"
import { WikiBreadcrumb } from "../../../components/wiki-breadcrumb"
import { WikiImage } from "../../../components/wiki-image"
import { WikiImageCredit as ImageCredit } from "../../../components/wiki-image-credit"
import "./hero-detail.css"
import { useWikiContext, wikiText } from "../../../context/wiki-context"
import { heroMeta, heroRoleLabels, notFoundMeta } from "../../../lib/seo/page-meta"
import { PublicEmbers } from "@aov/ui/components/public-embers"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { useScrolledPast } from "../../../lib/use-scrolled-past"
import { rememberHero } from "../../../lib/recent-heroes"

function heroMetaForm(form: HeroListForm, forms: readonly HeroListForm[], locale: string) {
  const role = formLabelRole(form, forms)
  return {
    key: form.formKey,
    label: (role && heroRoleLabels([role], locale)[0]) || form.name,
    isDefault: forms[0]?.id === form.id,
  }
}

const SWITCH_LOOKS: Record<string, HeroSwitchLook> = { mat: "face", "mui-ten": "chevron", chu: "word" }

function HeroArtwork({ hero, form, returnTo }: { hero: HeroListItem; form?: HeroListForm; returnTo: string }) {
  const scope = useWikiContext()
  const { locale } = scope
  const t = localeText(locale)
  // A past patch only changes the abilities; the rest of the page is today's hero (ADR-016).
  const past = !!(scope.seasonId || scope.patchVariantId)
  const current = useQuery(heroDetailQuery(hero.id, currentScope(scope)))
  const atPatch = useQuery({ ...heroDetailQuery(hero.id, scope), enabled: past })
  const query = past ? atPatch : current
  const detail = !past
    ? current.data
    : atPatch.data &&
      (current.data ? heroAtPatch(current.data, atPatch.data) : current.isError ? atPatch.data : undefined)
  // A hero with forms is read one form at a time: its gameplay, history and images, under the shared name (ADR-024).
  const formDetail = detail && selectedForm(detail, form?.formKey)
  const page = detail && heroWithForm(detail, formDetail)
  // The same reading the builds section shows; the title promises a build only once it is known to exist.
  const builds = useQuery({ ...heroBuildsQuery(page?.code ?? hero.code, scope.region), enabled: !!page })
  const media = { ...detail?.media, ...formDetail?.media }
  const gameplay = form ?? hero
  const formRole = form && hero.forms ? formLabelRole(form, hero.forms) : undefined
  const layout = usePageLayout()
  const [searchParams] = useSearchParams()
  const [failedUrls, setFailedUrls] = useState<string[]>([])
  const portrait = media.PORTRAIT?.currentVersion?.url
  const splash = media.SPLASH?.currentVersion?.url
  const artwork = [splash, portrait].find((url) => url && !failedUrls.includes(url))
  const kind = artwork && artwork === portrait ? "PORTRAIT" : "SPLASH"
  const head = media.HEAD?.currentVersion?.url || gameplay.head?.currentVersion?.url || hero.head?.currentVersion?.url
  const identityImage = [
    head,
    portrait,
    gameplay.portrait?.currentVersion?.url,
    hero.portrait?.currentVersion?.url,
  ].find((url) => url && !failedUrls.includes(url))
  // Once the name is under the phone header, the header carries the hero and the way to switch.
  const nameAway = useScrolledPast("hero-profile-title", 64, layout === "compact")
  const switcher = (
    <HeroQuickSwitch currentHeroId={hero.id} returnTo={returnTo} named={{ name: hero.name, head: identityImage }} />
  )
  // Kept for the quick switch's recently viewed row.
  useEffect(() => rememberHero(hero.code), [hero.code])
  const appearance = heroAppearance(hero.code)
  const style = {
    "--hero-accent": appearance.accent,
  } as CSSProperties

  // For review only: ?doi-tuong=mat|mui-ten|chu shows each look of the hero switch beside the name.
  const switchLook = SWITCH_LOOKS[searchParams.get("doi-tuong") ?? ""] ?? "face"
  const roles = localizedHeroOptions(HERO_ROLES, locale)
    .filter((role) => (page?.content.profile?.roles ?? gameplay.roles).includes(role.value))
    // The form switch above already shows the role that names the form being read.
    .filter((role) => role.value !== formRole)
  const lanes = localizedHeroOptions(HERO_POSITIONS, locale).filter((position) =>
    gameplay.positions?.includes(position.value),
  )

  const face = (
    <span className="wiki-hero-profile-head" aria-hidden="true">
      {identityImage ? (
        <WikiImage
          src={identityImage}
          alt=""
          width="52"
          height="52"
          loading="eager"
          decoding="async"
          onError={() => setFailedUrls((current) => [...current, identityImage])}
        />
      ) : (
        <span>{hero.name.charAt(0)}</span>
      )}
    </span>
  )

  const identity = (
    <>
      {/* A wide page shows where the hero sits in the Wiki; a compact one has its way back in the header. */}
      {layout !== "compact" && (
        <WikiBreadcrumb
          className="wiki-hero-profile-breadcrumb"
          steps={[
            { label: wikiText(locale, "Trang chủ", "Home"), to: scope.href("/") },
            { label: wikiText(locale, "Tướng", "Heroes"), to: scope.href(returnTo) },
            { label: hero.name },
          ]}
        />
      )}
      <div className="wiki-hero-profile-identity">
        {switchLook === "face" ? (
          <HeroQuickSwitch currentHeroId={hero.id} returnTo={returnTo} look="face">
            {face}
          </HeroQuickSwitch>
        ) : (
          face
        )}
        {/* The epithet sits under the name, beside the hero's face, as the game's hero card writes it. */}
        <div className="wiki-hero-profile-names">
          <div className="wiki-hero-profile-heading">
            <h1 id="hero-profile-title">{hero.name}</h1>
            {switchLook !== "face" && <HeroQuickSwitch currentHeroId={hero.id} returnTo={returnTo} look={switchLook} />}
          </div>
          {detail?.content.profile?.title && <p className="wiki-hero-epithet">{detail.content.profile.title}</p>}
        </div>
      </div>
      <HeroFormSwitch hero={hero} current={form} />
      {(page?.unscopedBaseline ?? gameplay.unscopedBaseline) && (
        <span className="wiki-hero-baseline">{wikiText(locale, "Dữ liệu nền · Chưa rõ mốc", "Undated baseline")}</span>
      )}
      {/*
       * What the hero is and where it plays, written plainly with the game's marks rather than as chips: the roles,
       * then the lanes after a thin rule.
       */}
      <div className="wiki-hero-role-strip">
        {roles.length > 0 && (
          <span className="wiki-hero-class" role="group" aria-label={wikiText(locale, "Vai trò", "Roles")}>
            {roles.map((role) => (
              <span key={role.value} title={wikiText(locale, "Vai trò", "Role")}>
                <HeroGlyph name={role.glyph} />
                {role.label}
              </span>
            ))}
          </span>
        )}
        {lanes.length > 0 && (
          <span className="wiki-hero-class" role="group" aria-label={wikiText(locale, "Vị trí", "Lanes")}>
            {lanes.map((position) => (
              <span key={position.value} title={wikiText(locale, "Vị trí", "Lane")}>
                <HeroGlyph name={position.glyph} />
                {position.label}
              </span>
            ))}
          </span>
        )}
        {/* The price and the videos wrap to the next line together, never one of them alone. */}
        <div className="wiki-hero-role-extras">
          <HeroPriceTag heroId={gameplay.id} fallbackHeroId={form ? hero.id : undefined} />
          <HeroVideoShortcuts heroId={hero.id} />
        </div>
      </div>
    </>
  )
  const art = (
    <section className="wiki-hero-profile" data-artwork={kind} aria-labelledby="hero-profile-title">
      {artwork && media[kind]?.currentVersion && (
        <ImageCredit
          className="wiki-hero-art-credit"
          sources={media[kind].currentVersion?.sources}
          contactHref={`/contact?assetId=${media[kind].assetId}&versionId=${media[kind].currentVersion?.versionId}`}
        />
      )}
      {splash && (
        <div
          className="wiki-hero-profile-atmosphere"
          style={{ backgroundImage: `url(${JSON.stringify(resizedImageUrl(splash, 384))})` }}
          aria-hidden="true"
        />
      )}
      {artwork ? (
        <WikiImage
          key={artwork}
          className="wiki-hero-profile-art"
          src={artwork}
          frameWidth={768}
          focus={media[kind]?.currentVersion?.focalPoint}
          alt={wikiText(locale, `Ảnh tướng ${hero.name}`, `${hero.name} artwork`)}
          fetchPriority="high"
          loading="eager"
          onError={() => setFailedUrls((current) => [...current, artwork])}
        />
      ) : query.isPending ? (
        <>
          <div className="wiki-hero-profile-art wiki-hero-art-skeleton wiki-skeleton" aria-hidden="true" />
          <span className="sr-only" role="status">
            {wikiText(locale, "Đang tải ảnh tướng…", "Loading hero artwork…")}
          </span>
        </>
      ) : (
        <div className="wiki-hero-profile-placeholder">
          {query.isError && (
            <button type="button" onClick={() => void query.refetch()}>
              {wikiText(locale, "Tải lại ảnh", "Retry artwork")}
            </button>
          )}
          {query.isSuccess && !artwork && (
            <span>{wikiText(locale, "Chưa có ảnh lớn", "Artwork is not available yet")}</span>
          )}
        </div>
      )}

      <PublicEmbers className="wiki-artwork-embers" count={layout === "compact" ? 14 : 28} />
      {layout === "compact" && <div className="wiki-hero-profile-content">{identity}</div>}
    </section>
  )
  const later = page?.laterObservation
  const skillText = (page?.derivedSkillText || page?.skillTextBehind) && (
    <HeroSkillTextNote derived={page.derivedSkillText} behind={page.skillTextBehind} />
  )
  const note =
    later || skillText ? (
      <>
        {later && <HeroLaterObservationNote later={later} />}
        {skillText}
      </>
    ) : undefined

  return (
    <HeroDetailLayout
      meta={
        builds.isPending
          ? null
          : heroMeta(
              {
                ...hero,
                roles: gameplay.roles,
                title: page?.content.profile?.title,
                summary: page?.content.profile?.summary,
                media,
                form: form && hero.forms ? heroMetaForm(form, hero.forms, locale) : undefined,
                hasBuild: hasPublishedBuild(builds.data),
              },
              locale,
            )
      }
      backTo={returnTo}
      style={style}
      headerCentre={nameAway ? switcher : undefined}
    >
      {page ? (
        <HeroHandbook
          hero={page}
          skinOwner={form ? hero.code : undefined}
          art={art}
          identity={identity}
          note={note}
          switcher={switcher}
        />
      ) : (
        <HeroStage art={art} identity={identity}>
          {query.isError ? (
            <div className="wiki-handbook-notice" role="status">
              {wikiText(locale, "Chưa tải được hồ sơ tướng.", "The hero profile could not be loaded.")}{" "}
              <button onClick={() => void query.refetch()}>{t("Thử lại", "Retry")}</button>
            </div>
          ) : (
            <p className="wiki-handbook-notice" role="status">
              {t("Đang tải…", "Loading…")}
            </p>
          )}
        </HeroStage>
      )}
    </HeroDetailLayout>
  )
}

export function HeroDetailPage() {
  const scope = useWikiContext()
  const { locale, region } = scope
  const t = localeText(locale)
  const { heroCode, formKey } = useParams()
  const location = useLocation()
  const catalog = useQuery(heroCatalogQuery(scope))
  // The static page names its hero, so its details load beside the hero list instead of after it.
  const client = useQueryClient()
  const early = prerenderedHeroId(location.pathname)
  useEffect(() => {
    if (early) void client.prefetchQuery(heroDetailQuery(early, currentScope({ region, locale })))
  }, [client, early, region, locale])
  const route = catalog.data ? resolveHeroRoute(catalog.data.items, heroCode, formKey) : undefined
  const previous = (location.state as { from?: unknown } | null)?.from
  const returnTo = typeof previous === "string" && /^\/hero(?:\?|$)/u.test(previous) ? previous : "/hero"

  if (route?.kind === "redirect")
    return <Navigate to={`${route.path}${location.search}${location.hash}`} state={location.state} replace />
  if (route?.kind === "hero")
    return <HeroArtwork key={route.hero.id} hero={route.hero} form={route.form} returnTo={returnTo} />
  if (catalog.isPending) return <HeroDetailLoading heroCode={heroCode} />

  return (
    <HeroDetailLayout meta={notFoundMeta(locale, location.pathname, "heroes")}>
      <div className="wiki-hero-profile-state wiki-mascot-state">
        <h1>
          {catalog.isError
            ? wikiText(locale, "Chưa tải được tướng", "Could not load this hero")
            : wikiText(locale, "Không tìm thấy tướng", "Hero not found")}
        </h1>
        {catalog.isError && (
          <button type="button" onClick={() => void catalog.refetch()}>
            {t("Thử lại", "Retry")}
          </button>
        )}
        <Link to={scope.href(returnTo)}>{wikiText(locale, "Về thư viện Tướng", "Back to the hero library")}</Link>
      </div>
    </HeroDetailLayout>
  )
}
