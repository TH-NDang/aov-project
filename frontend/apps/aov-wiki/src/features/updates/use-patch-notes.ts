import { useQueries } from "@tanstack/react-query"
import { useWikiContext, useWikiText } from "../../context/wiki-context"
import { entryContents } from "../../lib/entry-contents"
import { heroDetailQuery, type HeroDetail } from "../../lib/hero-api"
import { useHeroForms } from "../../lib/hero-form-index"
import {
  PATCH_PART_NAMES,
  placeId,
  type PatchEntryPart,
  type PatchPart,
  type PatchPlace,
} from "../../lib/patch-address"
import { FIX_KIND, isCatalogFix, splitHeroFixes } from "../../lib/patch-fixes"
import type { NoteRow } from "../../lib/patch-note-lines"
import { groupStanding, inPatchOrder, leadRole, roleStanding } from "../../lib/patch-order"
import { updatedShop } from "../../lib/patch-shop"
import { changedHeroArt, changeKind } from "../../lib/published-change-subjects"
import { shopRole } from "../../lib/shop-roles"
import {
  patchChangesQuery,
  testServerChangesQuery,
  type PatchChangeRow,
  type PatchRelease,
} from "../../lib/updates-api"
import { warehouseCatalogQuery, warehouseRemovedQuery } from "../../lib/warehouse-api"
import { warehouseImage, warehouseName, type WarehouseEntry, type WarehouseKind } from "../../lib/warehouse-types"
import { pathAtVersion } from "../../lib/test-build"
import { warehousePath } from "../../lib/wiki-catalog"
import { changeSetKind, parseChangeSummary } from "../../lib/wiki-change-format"
import type { ChangeDomain } from "../../lib/wiki-patch-changes"
import type { ArmoryEntry } from "./patch-armory"
import type { FixEntry } from "./patch-fixes"
import type { HeroEntry } from "./patch-hero-notes"
import type { ShopMapGroup } from "./patch-shop-map"
import { usePatchVideos } from "./patch-videos"
import { readSharedPatch, type SharedChange } from "./shared-patch"
import { useArmoryGroups } from "./use-armory-groups"

const DOMAINS: { domain: ChangeDomain; part: PatchEntryPart; tab?: WarehouseKind }[] = [
  { domain: "HERO", part: "hero" },
  { domain: "ITEM", part: "item", tab: "items" },
  { domain: "ENCHANTMENT", part: "enchantment", tab: "enchantments" },
  { domain: "ARCANA", part: "arcana", tab: "arcana" },
  { domain: "SPELL", part: "spell", tab: "spells" },
]

const titleCase = (code: string) => code.charAt(0).toUpperCase() + code.slice(1)

/**
 * The group an entry of the armory is read under (an item's shop group, an enchantment's branch, an arcana's colour),
 * its tier and its place in that tier, from the armory of the patch. An item no armory has yet stands where the patch
 * says the shop sells it: the shop has a column for each tier.
 */
function armoryPlace(entry: WarehouseEntry | undefined, row: PatchChangeRow) {
  const sold = entry?.content.shopPositions?.[0] ?? row.subject?.shopPositions?.[0]
  const { categoryCode, branchCode, color, tier, position, displayOrder } = entry?.content ?? {}
  return {
    category: categoryCode ?? branchCode ?? color ?? sold?.categoryCode ?? null,
    tier: tier ?? (typeof sold?.column === "number" ? sold.column + 1 : null),
    seat: position ?? displayOrder ?? sold?.row ?? null,
  }
}

/** Where an entry of the armory stands in its patch, `order` being the codes of its part's groups. */
const armoryStanding = (
  { kind, category, tier, seat }: Pick<ArmoryEntry, "kind" | "category" | "tier" | "seat">,
  order: readonly string[],
) => ({
  kind,
  group: groupStanding(category, order),
  tier,
  place: seat,
})

/**
 * Everything the notes of one patch show, read from the patch's changes in each domain: its heroes as they were then
 * (as they are now for a patch still on test, ADR-052), its armory entries with their pictures, pages and shop groups,
 * and what it fixed. Each entry gets a place on the page of its own, named as the links into the notes name it
 * (`shared`, ADR-087). The pages of a patch still on test open at that
 * patch, so they show its numbers; what it takes out of the shop opens as it is today.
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
  const pageOf = (path: string, removed = false) =>
    href(testServer && !removed ? pathAtVersion(path, { patchVariantId: release.variantId }) : path)
  // The abilities are read as this update left them; a page of a patch on test already opens at that patch.
  const abilityPathOf = (page: string) => (key: string) => {
    const at = variant && !variant.isCurrent ? { seasonId: variant.seasonId, patchVariantId: release.variantId } : {}
    const target = pathAtVersion(page, at)
    return `${target}${target.includes("?") ? "&" : "?"}skill=${encodeURIComponent(key)}#wiki-kit-title`
  }
  // Fixes are read apart from the balance changes: `rows` holds what the section shows, `fixes` what moves to the end.
  const sections = DOMAINS.map((domain, index) => {
    const all = results[index].data ?? []
    const split =
      domain.domain === "HERO"
        ? splitHeroFixes(all)
        : { main: all.filter((row) => !isCatalogFix(row)), fixes: all.filter(isCatalogFix) }
    return { ...domain, all, rows: split.main, fixes: split.fixes }
  })

  // The armory as of this update gives each entry its picture and shop group; read only for the kinds it changed.
  // An old patch the version picker does not offer reads today's, for the group and the tier each entry stands under.
  const catalogScope = { region: scope.region, locale: scope.locale, ...(drawn ? asOf : {}) }
  // One read per armory kind: the hero section has none, and two entries of one key would read it twice.
  const shelved = sections.filter((section) => section.tab)
  const catalogs = useQueries({
    queries: shelved.map((section) => ({
      ...warehouseCatalogQuery(section.tab ?? "items", catalogScope),
      // The browser keeps one copy of each armory: the version the reader picked, not this one.
      meta: undefined,
      enabled: !!section.tab && section.all.length > 0,
    })),
  })
  // An entry this update took out of the game is in no armory after it; the list of removed entries still draws it,
  // as it stands today, also for an old patch the version picker does not offer.
  const removedLists = useQueries({
    queries: shelved.map((section) => ({
      ...warehouseRemovedQuery(section.tab ?? "items", { region: scope.region, locale: scope.locale }),
      enabled: !!section.tab && section.all.some((row) => changeKind(row) === "REMOVED"),
    })),
  })
  const groupsOf = useArmoryGroups(sections.filter((section) => section.all.length > 0).map(({ domain }) => domain))
  // What a patch still on test brings in is in no armory of today: it is read at that patch, once published for it.
  const arrivals = useQueries({
    queries: shelved.map((section) => ({
      ...warehouseCatalogQuery(section.tab ?? "items", {
        region: scope.region,
        locale: scope.locale,
        patchVariantId: release.variantId,
      }),
      meta: undefined,
      enabled: testServer && !!section.tab && section.all.some((row) => changeKind(row) === "ADDED"),
    })),
  })
  const armoryItem = (domain: ChangeDomain, id: string | null | undefined) => {
    const index = shelved.findIndex((section) => section.domain === domain)
    if (!id || index < 0) return undefined
    return [catalogs, arrivals, removedLists]
      .map((lists) => lists[index]?.data?.find((item) => item.id === id))
      .find(Boolean)
  }
  const catalogEntry = (domain: ChangeDomain, row: Pick<PatchChangeRow, "subject" | "spellId">) =>
    armoryItem(domain, row.subject?.id ?? row.spellId)
  // Until its content is published, an entry that is not out yet has the picture its change brings along.
  const armoryImage = (row: PatchChangeRow, entry: WarehouseEntry | undefined) =>
    (entry && warehouseImage(entry)) ?? row.subject?.icon?.currentVersion?.url

  const heroSection = sections.find((section) => section.domain === "HERO")
  const heroRows = heroSection?.all ?? []
  // The hero as of this update gives its name and pictures, names its skills and tells how many levels each has.
  // Each is read straight from the row's hero, without waiting for the whole hero list.
  const heroIds = [...new Set(heroRows.flatMap((row) => (row.heroId ? [row.heroId] : [])))]
  // A hero the patch on test brings in can only be read at that patch, once its profile is published for it.
  const introduced = new Set(heroRows.flatMap((row) => (testServer && row.introducesHero ? [row.heroId] : [])))
  const details = useQueries({
    queries: heroIds.map((heroId) => ({
      ...heroDetailQuery(heroId, {
        region: scope.region,
        locale: scope.locale,
        ...(introduced.has(heroId) ? { patchVariantId: release.variantId } : asOf),
        includeUnscoped: false,
      }),
      enabled: drawn,
    })),
  })
  const detailOf = new Map(heroIds.map((heroId, index) => [heroId, details[index]]))
  const heroLook = (row: Pick<PatchChangeRow, "heroId" | "heroCode" | "media">) => {
    const read = row.heroId ? detailOf.get(row.heroId) : undefined
    const hero = read?.data
    return {
      hero,
      settled: !read || !read.isPending,
      name: hero?.content.profile?.name ?? titleCase(row.heroCode ?? ""),
      ...changedHeroArt(row, hero?.media),
    }
  }

  /** The role a hero is grouped under; a hero still on the test server is in no list, so its own page says it. */
  const roleOf = ({ row, hero }: { row: PatchChangeRow; hero?: HeroDetail }) =>
    leadRole(forms.listedOf(row) ?? (hero && { code: hero.code, ...hero.content.profile }))

  const videos = usePatchVideos(release.variantId).data ?? []
  const known = (row: NoteRow) => {
    if (row.heroId) {
      const look = heroLook(row)
      return { name: look.hero && look.name, image: look.image, art: look.portrait }
    }
    const entry = shelved.map(({ domain }) => catalogEntry(domain, row)).find(Boolean)
    return { image: entry && warehouseImage(entry) }
  }
  const changesOf = Object.fromEntries(sections.map(({ domain, all }) => [domain, all]))
  const shared = readSharedPatch(release, changesOf, known, { onTest: testServer, videos: videos.length > 0 })
  /** The places of the rows of a list, which the links' reading of the notes keeps in the same order. */
  const placed = (rows: readonly PatchChangeRow[], named: readonly SharedChange[], part?: PatchPart) =>
    new Map(
      rows.map((row, index): [PatchChangeRow, PatchPlace] => [
        row,
        { part: part ?? named[index]!.part, entry: named[index]!.entry },
      ]),
    )
  const spots = new Map([
    ...sections.flatMap(({ rows, part }) => [
      ...placed(
        rows,
        shared.entries.filter((entry) => entry.part === part),
      ),
    ]),
    ...placed(
      sections.flatMap((section) => section.fixes),
      shared.fixes,
      "fixes",
    ),
  ])
  const spotOf = (row: PatchChangeRow) => {
    const spot = spots.get(row)!
    return { spot, id: placeId(spot) }
  }

  // A hero with forms (ADR-024): each form is a card of its own under its full name and with its own pictures, as
  // any other hero's, without a way to its other forms. The part they share has no pictures of its own, since the
  // hero's are one form's.
  const recorded: (HeroEntry & { settled: boolean })[] = forms.together(heroSection?.rows ?? []).map((row, index) => {
    const look = heroLook(row)
    const shared = forms.isHolder(row.heroId)
    const formed = !!forms.holderIdOf(row)
    const own = changeSetKind(row)
    const path = formed ? forms.pathOf(row) : look.hero ? `/hero/${look.hero.code}` : null
    const page = path ? pageOf(path) : undefined
    return {
      ...look,
      ...(shared ? { image: undefined, splash: undefined } : {}),
      name: formed ? forms.nameOf(row) || look.name : look.name,
      key: String(row.id ?? index),
      ...spotOf(row),
      row,
      kind: own === "RELEASE" ? forms.kindOf(row) : own,
      launch: forms.launchOf(row),
      role: roleOf({ row, hero: look.hero }),
      summary: parseChangeSummary(row.summary).text,
      page,
      abilityPath: page ? abilityPathOf(page) : undefined,
      shared,
      holder: forms.holderIdOf(row),
      formOrder: forms.formOrderOf(row),
    }
  })
  const heroes = inPatchOrder(recorded, ({ kind, role }) => ({ kind, group: roleStanding(role) }))
  // A shared link to the patch previews the splash art of the first hero it changed most, as its static page does.
  const lead = inPatchOrder(recorded, ({ kind }) => ({ kind })).find((entry) => entry.splash)
  // Imported notes can carry one sentence for every hero; said once, it does not have to be read eight times.
  const sharedSummary =
    heroes.length > 1 && heroes.every((entry) => entry.summary === heroes[0].summary) ? heroes[0].summary : ""

  const armory = sections
    .filter((section) => section.domain !== "HERO" && section.rows.length)
    .map((section) => {
      const groups = groupsOf(section.domain)
      const order = groups.map((group) => group.code)
      const entries = section.rows.map((row): ArmoryEntry => {
        const entry = catalogEntry(section.domain, row)
        const target = row.subject?.id ?? row.spellId
        const kind = changeKind(row)
        const stands = armoryPlace(entry, row)
        const read = () => entry && entryContents(entry, scope.locale, (id) => armoryItem(section.domain, id))
        return {
          ...spotOf(row),
          name: row.subject?.displayName ?? row.name ?? row.subject?.code ?? row.code ?? "",
          kind,
          image: armoryImage(row, entry),
          page: target && section.tab ? pageOf(warehousePath(section.tab, target), kind === "REMOVED") : null,
          ...stands,
          group: groups.find(({ code }) => code === stands.category)?.name,
          place: row.subject?.shopPositions?.[0] ?? null,
          // For one that is new or whose note gives no figures; a patch still on test has the words of today for the rest.
          gives: drawn && (kind === "ADDED" || !parseChangeSummary(row.summary).text) ? read() : undefined,
          read,
          row,
        }
      })
      return { ...section, groups, entries: inPatchOrder(entries, (entry) => armoryStanding(entry, order)) }
    })

  // The shop as this patch leaves it, drawn from today's: only a patch still on test says where its items stand.
  const items = catalogs[shelved.findIndex((section) => section.domain === "ITEM")]?.data ?? []
  const itemEntries = armory.find((section) => section.domain === "ITEM")?.entries ?? []
  const entryOf = new Map(itemEntries.map((entry) => [entry.row.subject?.id, entry]))
  const soldItem = new Map(items.map((item) => [item.id, item]))
  const shop: ShopMapGroup[] = !items.length
    ? []
    : updatedShop(
        items.map((item) => ({ id: item.id, places: item.kind === "items" ? (item.content.shopPositions ?? []) : [] })),
        itemEntries.flatMap((entry) =>
          entry.row.subject
            ? [{ id: entry.row.subject.id, kind: entry.kind, places: entry.row.subject.shopPositions }]
            : [],
        ),
        groupsOf("ITEM").map((group) => group.code),
      ).map(({ category, columns, added }) => ({
        category,
        added: added.length,
        columns: columns.map((cells) =>
          cells.map((ids) =>
            ids.map((id) => {
              const item = soldItem.get(id)
              const entry = entryOf.get(id)
              const sold = entry?.row.subject?.shopPositions?.find((place) => place.categoryCode === category)
              return added.includes(id) && entry
                ? { id, name: entry.name, image: entry.image, spot: entry.spot, role: shopRole(sold?.variant) }
                : { id, name: item ? warehouseName(item, scope.locale) : "", image: item && warehouseImage(item) }
            }),
          ),
        ),
      }))

  // Fixed heroes come first, then each part of the armory, ordered as their changes are.
  const fixes = sections.flatMap((section) => {
    if (section.domain === "HERO") {
      const fixed = section.fixes.map((row) => {
        const look = heroLook(row)
        const page = look.hero ? pageOf(`/hero/${look.hero.code}`) : undefined
        const abilityPath = page ? abilityPathOf(page) : undefined
        return { ...look, ...spotOf(row), kind: FIX_KIND, page, abilityPath, row } satisfies FixEntry
      })
      return inPatchOrder(fixed, (entry) => ({ group: roleStanding(roleOf(entry)) }))
    }
    const groups = groupsOf(section.domain)
    const order = groups.map((group) => group.code)
    const standing = (row: PatchChangeRow) => armoryStanding(armoryPlace(catalogEntry(section.domain, row), row), order)
    return inPatchOrder(section.fixes, standing).map((row): FixEntry => {
      const target = row.subject?.id ?? row.spellId
      const entry = catalogEntry(section.domain, row)
      const { category, tier } = armoryPlace(entry, row)
      return {
        ...spotOf(row),
        name: row.subject?.displayName ?? row.name ?? row.subject?.code ?? row.code ?? "",
        kind: FIX_KIND,
        image: armoryImage(row, entry),
        page: target && section.tab ? pageOf(warehousePath(section.tab, target)) : null,
        domainLabel: text(...PATCH_PART_NAMES[section.part]),
        group: groups.find(({ code }) => code === category)?.name,
        tier,
        read: () => entry && entryContents(entry, scope.locale, (id) => armoryItem(section.domain, id)),
        row,
      }
    })
  })

  // Armory records still keep a link each; a hero's change cites the patch's links and has none of its own.
  const recordedSource = sections
    .filter((section) => section.domain !== "HERO")
    .flatMap((section) => section.all)
    .map((row) => row.sourceUrl)
    .find((url) => url && /^https:\/\//i.test(url))

  return {
    variant,
    shared,
    /** The abilities of a hero as this update left them, which its changes are read with. */
    skillsOf: (heroId: string | undefined) =>
      (heroId ? detailOf.get(heroId)?.data?.content.skills?.skills : undefined) ?? [],
    heroes,
    lead,
    sharedSummary,
    armory,
    shop,
    fixes,
    videos,
    recordedSource,
    pending: results.some((result) => result.isPending),
    failed: results.some((result) => result.isError),
    retry: () => results.forEach((result) => result.isError && void result.refetch()),
  }
}
