import { groupKinds, groupRows } from "@aov/ui/lib/hero-form-changes"
import { useQueries, useQuery } from "@tanstack/react-query"
import { useWikiContext, useWikiText } from "../../context/wiki-context"
import { heroDetailQuery } from "../../lib/hero-api"
import { useHeroForms } from "../../lib/hero-form-index"
import { FIX_KIND, isCatalogFix, splitHeroFixes } from "../../lib/patch-fixes"
import { changeKind } from "../../lib/published-change-subjects"
import {
  patchChangesQuery,
  testServerChangesQuery,
  type PatchChangeRow,
  type PatchRelease,
} from "../../lib/updates-api"
import { warehouseCatalogQuery, warehouseGroupsQuery } from "../../lib/warehouse-api"
import { warehouseImage, type WarehouseKind } from "../../lib/warehouse-types"
import { warehousePath } from "../../lib/wiki-catalog"
import { parseChangeSummary } from "../../lib/wiki-change-format"
import type { ChangeDomain } from "../../lib/wiki-patch-changes"
import type { ArmoryEntry } from "./patch-armory"
import type { FixEntry } from "./patch-fixes"
import type { HeroEntry } from "./patch-hero-notes"
import type { HeroPart } from "./patch-hero-part"

export const DOMAINS: { domain: ChangeDomain; title: [string, string]; tab?: WarehouseKind }[] = [
  { domain: "HERO", title: ["Tướng", "Heroes"] },
  { domain: "ITEM", title: ["Trang bị", "Equipment"], tab: "items" },
  { domain: "ENCHANTMENT", title: ["Phù hiệu", "Enchantments"], tab: "enchantments" },
  { domain: "ARCANA", title: ["Bảng ngọc", "Arcana"], tab: "arcana" },
  { domain: "SPELL", title: ["Phụ trợ", "Talents"], tab: "spells" },
]

const titleCase = (code: string) => code.charAt(0).toUpperCase() + code.slice(1)

/** The shop group an item is sold under: its own, else the group of its first place in the shop. */
const shopGroupOf = (content: { categoryCode?: string | null; shopPositions?: { categoryCode: string }[] }) =>
  content.categoryCode ?? content.shopPositions?.[0]?.categoryCode ?? null

/**
 * Everything the notes of one patch show, read from the patch's changes in each domain: its heroes as they were then
 * (as they are now for a patch still on test, ADR-052), its armory entries with their pictures, pages and shop groups,
 * and what it fixed. Each entry gets a place on the page of its own.
 */
export function usePatchNotes(release: PatchRelease, testServer: boolean) {
  const scope = useWikiContext()
  const { href } = scope
  const text = useWikiText()
  const forms = useHeroForms()
  const results = useQueries({
    queries: DOMAINS.map(({ domain }) =>
      testServer ? testServerChangesQuery(scope, release, domain) : patchChangesQuery(scope, release, domain),
    ),
  })
  const variant = testServer ? undefined : scope.options?.patches.find((patch) => patch.id === release.variantId)
  // A released patch draws its heroes and armory as they were then; a patch still on test, as they are today.
  const drawn = testServer || !!variant
  const asOf = testServer ? {} : { seasonId: variant?.seasonId, patchVariantId: release.variantId }
  // Fixes are read apart from the balance changes: `rows` holds what the section shows, `fixes` what moves to the end.
  const sections = DOMAINS.map((domain, index) => {
    const all = results[index].data ?? []
    const split =
      domain.domain === "HERO"
        ? splitHeroFixes(all)
        : { main: all.filter((row) => !isCatalogFix(row)), fixes: all.filter(isCatalogFix) }
    return { ...domain, id: `patch-${domain.domain.toLowerCase()}`, all, rows: split.main, fixes: split.fixes }
  })

  // The armory as of this update gives each entry its picture and shop group; read only for the kinds it changed.
  const catalogScope = { region: scope.region, locale: scope.locale, ...asOf }
  // One read per armory kind: the hero section has none, and two entries of one key would read it twice.
  const shelved = sections.filter((section) => section.tab)
  const catalogs = useQueries({
    queries: shelved.map((section) => ({
      ...warehouseCatalogQuery(section.tab ?? "items", catalogScope),
      // The browser keeps one copy of each armory: the version the reader picked, not this one.
      meta: undefined,
      enabled: !!section.tab && drawn && section.all.length > 0,
    })),
  })
  const itemSection = sections.find((section) => section.domain === "ITEM")
  const shopGroups = useQuery({ ...warehouseGroupsQuery("items", scope.locale), enabled: !!itemSection?.rows.length })
  const catalogEntry = (domain: ChangeDomain, row: PatchChangeRow) => {
    const id = row.subject?.id ?? row.spellId
    const index = shelved.findIndex((section) => section.domain === domain)
    return id && index >= 0 ? catalogs[index]?.data?.find((item) => item.id === id) : undefined
  }

  const heroSection = sections.find((section) => section.domain === "HERO")
  const heroRows = heroSection?.all ?? []
  // The hero as of this update gives its name and pictures, names its skills and tells how many levels each has.
  // Each is read straight from the row's hero, without waiting for the whole hero list.
  // A hero with forms is read too, for the name, pictures and page its forms' notes stand under (ADR-024).
  const heroIds = [...new Set(heroRows.flatMap((row) => [row.heroId, row.holderId].filter((id) => !!id) as string[]))]
  const details = useQueries({
    queries: heroIds.map((heroId) => ({
      ...heroDetailQuery(heroId, {
        region: scope.region,
        locale: scope.locale,
        ...asOf,
        includeUnscoped: false,
      }),
      enabled: drawn,
    })),
  })
  const taken = new Set<string>()
  // A place on the page for each entry; a hero listed twice in one update still gets a place of its own.
  const place = (wanted: string) => {
    let id = wanted
    for (let copy = 2; taken.has(id); copy++) id = `${wanted}-${copy}`
    taken.add(id)
    return id
  }
  const detailOf = new Map(heroIds.map((heroId, index) => [heroId, details[index]]))
  const heroLook = (row: PatchChangeRow) => {
    const read = row.heroId ? detailOf.get(row.heroId) : undefined
    const hero = read?.data
    return {
      hero,
      settled: !read || !read.isPending,
      name: hero?.content.profile?.name ?? titleCase(row.heroCode ?? ""),
      image: hero?.media.HEAD?.currentVersion?.url ?? hero?.media.PORTRAIT?.currentVersion?.url,
      portrait: hero?.media.PORTRAIT?.currentVersion?.url,
      splash: hero?.media.SPLASH?.currentVersion?.url,
    }
  }
  // One card per hero: a hero with forms gathers its forms' change sets, and its shared part's, as parts of its card.
  const heroes: (HeroEntry & { settled: boolean })[] = forms.group(heroSection?.rows ?? []).map((group, index) => {
    const parts = groupRows(group).map((row, at): HeroPart => {
      const look = heroLook(row)
      const path = forms.pathOf(row)
      return {
        key: String(row.id ?? `${index}-${at}`),
        row,
        hero: look.hero,
        kind: forms.kindOf(row),
        summary: parseChangeSummary(row.summary).text,
        form: group.hasForms && row.heroId !== group.heroId ? forms.labelOf(row) : undefined,
        shared: group.hasForms && row.heroId === group.heroId,
        page: path ? href(path) : null,
      }
    })
    const first = groupRows(group)[0]
    const own = group.hasForms
      ? heroLook({ heroId: group.heroId, heroCode: group.heroCode ?? undefined })
      : heroLook(first)
    const listed = forms.lookOf(group)
    const kinds = groupKinds(parts.map((part) => part.kind))
    // A hero with forms shows the own pictures of the forms its card speaks of, as the game marks its forms; a card of
    // the shared part alone shows every form's. The hero's own picture is one form's, so it never stands for the rest.
    const looks = group.hasForms
      ? forms.formLooks(
          group.heroId,
          parts.flatMap((part) => (part.shared ? [] : [part.row.heroId])),
        )
      : []
    const images = looks.flatMap((look) => look.image ?? [])
    const lead = looks.length === 1 ? looks[0] : undefined
    const leadRow = lead && groupRows(group).find((row) => row.heroId === lead.id)
    return {
      key: group.heroId,
      id: place(`patch-hero-${group.heroCode ?? index}`),
      heroId: group.heroId,
      // Today's name of a hero with forms: a form recorded under an older name reads as it does now.
      name: (group.hasForms ? listed?.name : undefined) ?? own.name ?? listed?.name ?? "",
      kind: kinds[0] ?? null,
      kinds,
      image: (images.length === 1 ? images[0] : undefined) ?? own.image ?? listed?.image ?? heroLook(first).image,
      images: images.length > 1 ? images : undefined,
      portraits: looks.length > 1 ? looks.flatMap((look) => look.portrait ?? look.image ?? []) : undefined,
      formImages: group.hasForms ? forms.formLooks(group.heroId).flatMap((look) => look.image ?? []) : undefined,
      portrait:
        (looks[0]?.portrait ?? looks[0]?.image) || (own.portrait ?? listed?.portrait ?? heroLook(first).portrait),
      splash: (leadRow ? heroLook(leadRow).splash : undefined) ?? own.splash ?? heroLook(first).splash,
      page: group.hasForms && listed ? href(listed.path) : (parts[0]?.page ?? null),
      parts,
      settled: own.settled && parts.every((part) => heroLook(part.row).settled),
    }
  })
  // Imported notes can carry one sentence for every hero; said once, it does not have to be read eight times.
  const summaries = heroes.flatMap((entry) => entry.parts.map((part) => part.summary))
  const sharedSummary = summaries.length > 1 && summaries.every((line) => line === summaries[0]) ? summaries[0] : ""

  const armory = sections
    .filter((section) => section.domain !== "HERO" && section.rows.length)
    .map((section) => ({
      ...section,
      entries: section.rows.map((row, index): ArmoryEntry => {
        const entry = catalogEntry(section.domain, row)
        const target = row.subject?.id ?? row.spellId
        return {
          id: place(`${section.id}-${row.subject?.code ?? row.code ?? index}`),
          name: row.subject?.displayName ?? row.name ?? row.subject?.code ?? row.code ?? "",
          kind: changeKind(row),
          image: entry && warehouseImage(entry),
          page: target && section.tab ? href(warehousePath(section.tab, target)) : null,
          category: entry?.kind === "items" ? shopGroupOf(entry.content) : null,
          row,
        }
      }),
    }))

  const fixes = sections.flatMap((section) =>
    section.fixes.map((row, index): FixEntry => {
      if (section.domain === "HERO") {
        const look = heroLook(row)
        const path = forms.pathOf(row)
        return {
          ...look,
          // A form is named with its hero, as it reads today (ADR-024).
          name: forms.holderOf(row) ? forms.nameOf(row) : look.name,
          id: place(`patch-fix-${row.heroCode ?? index}`),
          kind: FIX_KIND,
          page: path ? href(path) : null,
          row,
        }
      }
      const target = row.subject?.id ?? row.spellId
      const entry = catalogEntry(section.domain, row)
      return {
        id: place(`patch-fix-${row.subject?.code ?? row.code ?? index}`),
        name: row.subject?.displayName ?? row.name ?? row.subject?.code ?? row.code ?? "",
        kind: FIX_KIND,
        image: entry && warehouseImage(entry),
        page: target && section.tab ? href(warehousePath(section.tab, target)) : null,
        domainLabel: text(...section.title),
        row,
      }
    }),
  )

  // Armory records still keep a link each; a hero's change cites the patch's links and has none of its own.
  const recordedSource = sections
    .filter((section) => section.domain !== "HERO")
    .flatMap((section) => section.all)
    .map((row) => row.sourceUrl)
    .find((url) => url && /^https:\/\//i.test(url))

  return {
    variant,
    heroSection,
    heroes,
    sharedSummary,
    armory,
    shopGroups: shopGroups.data ?? [],
    fixes,
    recordedSource,
    pending: results.some((result) => result.isPending),
    failed: results.some((result) => result.isError),
    retry: () => results.forEach((result) => result.isError && void result.refetch()),
  }
}
