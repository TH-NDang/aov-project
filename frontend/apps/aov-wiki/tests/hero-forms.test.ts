import assert from "node:assert/strict"
import { test } from "node:test"
import type { HeroDetail, HeroListItem } from "../src/lib/hero-api.ts"
import {
  currentScope,
  formLabelRole,
  heroAtPatch,
  heroFormPath,
  heroWithForm,
  formsTogether,
  libraryHeroes,
  libraryRuns,
  resolveHeroRoute,
  selectedForm,
} from "../src/lib/hero-forms.ts"
import { buildStaticPages, renderSitemap, type PublishedCatalog } from "../src/lib/seo/static-pages.ts"
import { wikiScrollKey } from "../src/lib/wiki-catalog.ts"

const ad = {
  id: "form-ad",
  code: "flowborn-marksman",
  formKey: "marksman",
  formerCodes: ["flowborn-ad"],
  revisionId: "rev-ad",
  name: "Flowborn Xạ thủ",
  actualLocale: "vi-VN",
  roles: ["MARKSMAN" as const],
  positions: ["DRAGON" as const],
}
const mid = {
  ...ad,
  id: "form-mid",
  code: "flowborn-mage",
  formKey: "mage",
  formerCodes: ["flowborn-mid"],
  name: "Flowborn Pháp sư",
  roles: ["MAGE" as const],
}
const flowborn: HeroListItem = {
  id: "hero-flowborn",
  code: "flowborn",
  revisionId: "rev-flowborn",
  name: "Flowborn",
  actualLocale: "vi-VN",
  roles: ["MARKSMAN", "MAGE"],
  forms: [ad, mid],
}
const airi: HeroListItem = {
  id: "hero-airi",
  code: "airi",
  revisionId: "rev-airi",
  name: "Airi",
  actualLocale: "vi-VN",
  roles: ["ASSASSIN"],
}
const items = [airi, flowborn]

test("the default form keeps the hero's address and every other form has its own", () => {
  assert.equal(heroFormPath("flowborn", "marksman", [ad, mid]), "/hero/flowborn")
  assert.equal(heroFormPath("flowborn", "mage", [ad, mid]), "/hero/flowborn/mage")
  assert.equal(heroFormPath("airi"), "/hero/airi")
})

test("a hero page opens its default form, a known form, or falls back from an unknown one", () => {
  assert.deepEqual(resolveHeroRoute(items, "flowborn"), { kind: "hero", hero: flowborn, form: ad })
  assert.deepEqual(resolveHeroRoute(items, "flowborn", "mage"), { kind: "hero", hero: flowborn, form: mid })
  assert.deepEqual(resolveHeroRoute(items, "flowborn", "tank"), { kind: "redirect", path: "/hero/flowborn" })
  assert.deepEqual(resolveHeroRoute(items, "airi"), { kind: "hero", hero: airi, form: undefined })
  assert.deepEqual(resolveHeroRoute(items, "airi", "x"), { kind: "redirect", path: "/hero/airi" })
  assert.deepEqual(resolveHeroRoute(items, "missing"), { kind: "missing" })
})

test("a form's own code or id leads to the form on the hero's page", () => {
  assert.deepEqual(resolveHeroRoute(items, "flowborn-marksman"), { kind: "redirect", path: "/hero/flowborn" })
  assert.deepEqual(resolveHeroRoute(items, "flowborn-mage"), { kind: "redirect", path: "/hero/flowborn/mage" })
  assert.deepEqual(resolveHeroRoute(items, "form-mid"), { kind: "redirect", path: "/hero/flowborn/mage" })
  assert.deepEqual(resolveHeroRoute(items, "hero-flowborn", "mage"), { kind: "hero", hero: flowborn, form: mid })
})

test("a code or key a form had before leads to the form under its new key", () => {
  assert.deepEqual(resolveHeroRoute(items, "flowborn-ad"), { kind: "redirect", path: "/hero/flowborn" })
  assert.deepEqual(resolveHeroRoute(items, "flowborn-mid"), { kind: "redirect", path: "/hero/flowborn/mage" })
  assert.deepEqual(resolveHeroRoute(items, "flowborn", "mid"), { kind: "redirect", path: "/hero/flowborn/mage" })
  assert.deepEqual(resolveHeroRoute(items, "flowborn", "ad"), { kind: "redirect", path: "/hero/flowborn" })
})

test("the switcher names a form by its first role unless another form shares it", () => {
  assert.equal(formLabelRole(ad, [ad, mid]), "MARKSMAN")
  assert.equal(formLabelRole(ad, [ad, { ...mid, roles: ["MARKSMAN"] }]), undefined)
  assert.equal(formLabelRole({ roles: [] }, [ad]), undefined)
})

test("a form is read under the shared name, title and lore with its own gameplay", () => {
  const context = {
    region: "VN",
    requestedLocale: "vi-VN",
    patch: { id: "p", code: "p" },
    ruleset: { id: "r", code: "r" },
  }
  const hero: HeroDetail = {
    id: "hero-flowborn",
    code: "flowborn",
    revisionId: "rev-flowborn",
    context,
    media: {},
    content: { profile: { name: "Flowborn", roles: [], title: "Hậu duệ Khởi Nguyên", lore: "Truyện", summary: null } },
    forms: [
      {
        id: "form-mid",
        code: "flowborn-mage",
        revisionId: "rev-mid",
        formKey: "mage",
        displayOrder: 2,
        media: {},
        content: {
          profile: { name: "Flowborn Pháp sư", roles: ["MAGE"], summary: "Đứng cạnh đồng đội" },
          skills: { skills: [{ skillKey: "skill-1-1", kind: "ACTIVE", displayOrder: 1 }] },
        },
      },
    ],
  }
  assert.equal(selectedForm(hero, "tank")?.formKey, "mage")
  const page = heroWithForm(hero, selectedForm(hero, "mage"))
  assert.equal(page.id, "form-mid")
  assert.equal(page.revisionId, "rev-mid")
  assert.equal(page.context, context)
  assert.deepEqual(page.content.profile, {
    name: "Flowborn",
    title: "Hậu duệ Khởi Nguyên",
    summary: "Đứng cạnh đồng đội",
    lore: "Truyện",
    roles: ["MAGE"],
  })
  assert.equal(page.content.skills?.skills?.[0].skillKey, "skill-1-1")
  assert.equal(heroWithForm(hero, undefined), hero)
})

test("switching forms keeps the reader's scroll position, other pages still start at the top", () => {
  assert.equal(wikiScrollKey("/hero/flowborn/mage"), wikiScrollKey("/hero/flowborn"))
  assert.notEqual(wikiScrollKey("/hero/flowborn"), wikiScrollKey("/hero/airi"))
  assert.equal(wikiScrollKey("/hero"), "/hero")
})

test("each published form has a static page; former addresses lead to it without being listed", () => {
  const catalog: PublishedCatalog = {
    heroes: [
      {
        id: "hero-flowborn",
        code: "flowborn",
        name: "Flowborn",
        roles: ["MARKSMAN", "MAGE"],
        title: "Hậu duệ Khởi Nguyên",
        media: {},
        skills: [],
        skins: [{ name: "Trang phục chung" }],
        forms: [
          { ...ad, skills: [{ name: "Nỏ tiễn phá không", description: "bắn" }], skins: [] },
          { ...mid, summary: "Pháp sư", skills: [{ name: "Dòng chảy pháp trận", description: "nổ" }], skins: [] },
        ],
      },
    ],
    skins: [],
    warehouse: { items: [], enchantments: [], arcana: [], spells: [] },
    terms: [],
    patches: [],
    modes: [],
  }
  const pages = buildStaticPages([{ locale: "vi-VN", catalog }])
  const at = (pagePath: string) => pages.find((page) => page.path === pagePath)

  const marksman = at("/vi/tuong/flowborn")!
  assert.equal(marksman.listed, true)
  assert.equal(marksman.meta.heading, "Flowborn — Hậu duệ Khởi Nguyên")
  assert.match(marksman.body, /Nỏ tiễn phá không/)
  assert.match(marksman.body, /Trang phục chung/)
  assert.match(marksman.body, /href="\/vi\/tuong\/flowborn\/mage"/)

  const mage = at("/vi/tuong/flowborn/mage")!
  assert.equal(mage.listed, true)
  assert.equal(mage.meta.path, "/vi/tuong/flowborn/mage")
  assert.equal(mage.internalPath, "/hero/flowborn/mage")
  assert.equal(mage.meta.heading, "Flowborn (Pháp sư) — Hậu duệ Khởi Nguyên")
  assert.match(mage.body, /Dòng chảy pháp trận/)
  assert.doesNotMatch(mage.body, /Nỏ tiễn phá không/)

  for (const [alias, canonical] of [
    ["/hero/flowborn", "/vi/tuong/flowborn"],
    ["/hero/flowborn-marksman", "/vi/tuong/flowborn"],
    ["/hero/flowborn-ad", "/vi/tuong/flowborn"],
    ["/hero/form-ad", "/vi/tuong/flowborn"],
    ["/hero/hero-flowborn", "/vi/tuong/flowborn"],
    ["/hero/flowborn/marksman", "/vi/tuong/flowborn"],
    ["/hero/flowborn/ad", "/vi/tuong/flowborn"],
    ["/hero/flowborn-mage", "/vi/tuong/flowborn/mage"],
    ["/hero/flowborn-mid", "/vi/tuong/flowborn/mage"],
    ["/hero/flowborn/mid", "/vi/tuong/flowborn/mage"],
    ["/hero/form-mid", "/vi/tuong/flowborn/mage"],
  ]) {
    assert.equal(at(alias)?.redirect?.targets["vi-VN"], canonical, alias)
    assert.equal(at(alias)?.listed, false, alias)
  }
  // The language's own address under the earlier key was in the sitemap, so it gets a page that moves on too.
  for (const [former, canonical] of [
    ["/vi/tuong/flowborn/mid", "/vi/tuong/flowborn/mage"],
    ["/vi/tuong/flowborn/ad", "/vi/tuong/flowborn"],
  ]) {
    assert.equal(at(former)?.redirect?.targets["vi-VN"], canonical, former)
    assert.equal(at(former)?.listed, false, former)
  }
  const sitemap = renderSitemap(pages, "https://wiki.example.test")
  assert.ok(sitemap.includes("<loc>https://wiki.example.test/vi/tuong/flowborn/mage</loc>"))
  assert.ok(!sitemap.includes("flowborn-ad"))
  assert.ok(!sitemap.includes("flowborn/mid"))
})

test("a past patch changes only the abilities and keeps the rest of today's hero", () => {
  const hero = (skillName: string, hp: number, title: string, icon?: string) =>
    ({
      id: "h",
      code: "natalya",
      revisionId: `r-${skillName}`,
      context: { patch: { code: skillName } },
      media: {},
      skillMedia: icon ? { "skill-2-1": { assetId: icon, semanticType: "SKILL" } } : {},
      content: {
        profile: { name: "Natalya", roles: ["MAGE"], title },
        skills: { skills: [{ skillKey: "skill-2-1", kind: "ACTIVE", displayOrder: 2, name: skillName }] },
        combatStats: { values: [{ statKey: "HP", baseValue: hp }] },
      },
      forms: [
        {
          formKey: "main",
          code: "natalya",
          displayOrder: 0,
          media: {},
          content: {
            skills: { skills: [{ skillKey: "f", kind: "ACTIVE", displayOrder: 0, name: `form ${skillName}` }] },
          },
        },
      ],
    }) as unknown as HeroDetail
  const today = hero("today", 3673, "Hiểm họa địa ngục", "today-icon")
  const past = { ...hero("past", 3500, "old title"), laterObservation: { patchVariantId: "p", patchCode: "x" } }

  const page = heroAtPatch(today, past)

  assert.equal(page.content.skills?.skills?.[0]?.name, "past")
  assert.equal(page.content.profile?.title, "Hiểm họa địa ngục")
  assert.equal(page.content.combatStats?.values?.[0]?.baseValue, 3673)
  assert.equal(page.skillMedia?.["skill-2-1"]?.assetId, "today-icon")
  assert.equal(page.revisionId, "r-today")
  assert.deepEqual(page.context, past.context)
  assert.deepEqual(page.laterObservation, past.laterObservation)
  assert.equal(page.forms?.[0]?.content.skills?.skills?.[0]?.name, "form past")
  assert.deepEqual(
    currentScope({ region: "VN", locale: "vi-VN", seasonId: "s", patchVariantId: "p", includeUnscoped: true }),
    {
      region: "VN",
      locale: "vi-VN",
      seasonId: "",
      patchVariantId: "",
      includeUnscoped: false,
    },
  )
})

test("a hero read at another version keeps what that version says of its ability text", () => {
  const hero = {
    context: {},
    media: {},
    content: {},
    forms: [{ formKey: "main", content: {} }],
  } as unknown as HeroDetail
  const behind = { patchVariantId: "beta", patchCode: "2027-s1" }
  const derived = { applied: 2, unapplied: 0, mechanics: 1 }

  const later = heroAtPatch(hero, { ...hero, skillTextBehind: behind })
  const earlier = heroAtPatch(hero, { ...hero, forms: [{ ...hero.forms![0]!, derivedSkillText: derived }] })

  assert.deepEqual(later.skillTextBehind, behind)
  assert.deepEqual(earlier.forms?.[0]?.derivedSkillText, derived)
})

test("the library shows each form as a hero of its own, side by side, opening its place on the hero's page", () => {
  const listed = libraryHeroes(items)
  assert.deepEqual(
    listed.map((hero) => [hero.id, hero.name, hero.roles, hero.holderId, hero.path]),
    [
      ["hero-airi", "Airi", ["ASSASSIN"], undefined, undefined],
      ["form-ad", "Flowborn Xạ thủ", ["MARKSMAN"], "hero-flowborn", "/hero/flowborn"],
      ["form-mid", "Flowborn Pháp sư", ["MAGE"], "hero-flowborn", "/hero/flowborn/mage"],
    ],
  )
  assert.equal(listed[1]?.forms, undefined)
  assert.deepEqual(
    listed.map((hero) => hero.formOrder),
    [undefined, 0, 1],
  )
})

test("a list keeps a hero's forms next to each other, in the game's order, where the first of them stands", () => {
  const [airi, formAd, formMid] = libraryHeroes(items)
  const zata = { ...airi!, id: "hero-zata", name: "Zata" }
  assert.deepEqual(
    formsTogether([formMid!, airi!, zata, formAd!]).map((hero) => hero.id),
    ["form-ad", "form-mid", "hero-airi", "hero-zata"],
  )
})

test("the release order puts each form at its own date, newest first, while A-Z keeps the forms together", () => {
  const [airi, formAd, formMid] = libraryHeroes(items)
  // Neither form's place is next to the other in the release order: Airi came out between them.
  const releases = new Map(
    [
      ["form-ad", "2026-04-08"],
      ["hero-airi", "2026-04-15"],
      ["form-mid", "2026-04-23"],
    ].map(([id, releasedOn]) => [id!, { releasedOn: releasedOn!, datePrecision: "DAY" as const }]),
  )
  const options = {
    standings: new Map(),
    difficultyMaximum: 10,
    bandLabel: (band: string) => band,
    unplaced: "none",
    locale: "vi-VN",
    releases,
  }
  const order = (sort: "release" | "name") =>
    libraryRuns([airi!, formAd!, formMid!], sort, options).flatMap((run) => run.heroes.map((hero) => hero.id))
  assert.deepEqual(order("release"), ["form-mid", "hero-airi", "form-ad"])
  assert.deepEqual(order("name"), ["hero-airi", "form-ad", "form-mid"])
})
