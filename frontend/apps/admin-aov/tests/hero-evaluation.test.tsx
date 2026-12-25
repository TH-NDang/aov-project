import assert from "node:assert/strict"
import { test } from "node:test"
import * as React from "react"
import { act } from "react"
import { cleanTraits, suggestTraits, withTraitDetail } from "../src/features/publishing/model/assessment/hero-traits"
import { draftHeroNotes } from "../src/features/publishing/model/assessment/hero-notes-draft"
import type { HeroRankingReading } from "@/lib/api/publishing-api"
import type { Content, Skill, Trait } from "@/lib/hero-types"
import { createWindow, installWindow } from "./fixtures/dom"

const skill = (
  skillKey: string,
  kind: Skill["kind"],
  name: string,
  description: string,
  source: Record<string, unknown> = {},
): Skill => ({
  skillKey,
  kind,
  formKey: null,
  displayOrder: Number(skillKey.replace(/\D/g, "") || 0),
  iconAssetId: null,
  translations: [{ locale: "vi-VN", name, description }],
  effects: [{ effectType: "SOURCE_SNAPSHOT", metadata: source }],
})

const kit: Skill[] = [
  skill(
    "passive",
    "PASSIVE",
    "Lưỡi hái",
    "Cường hóa đánh thường kế tiếp gây thêm sát thương chuẩn bằng 5% máu tối đa của mục tiêu.",
  ),
  skill("skill-1", "ACTIVE", "Xung phong", "Lướt tới vị trí chỉ định, gây 200 sát thương vật lý.", {
    tags: ["Dịch chuyển", "Vật lý"],
    cooldown: { value: 6 },
  }),
  skill(
    "skill-2",
    "ACTIVE",
    "Địa chấn",
    "Đập xuống đất, gây 150 sát thương phép và làm choáng kẻ địch trong phạm vi 1 giây. Bản thân miễn nhiễm hiệu ứng choáng khi tung chiêu.",
  ),
  // No Vietnamese text: the reading rules have nothing to read.
  { ...skill("skill-3", "ACTIVE", "", ""), translations: [{ locale: "en-US", name: "Rage", description: "Stuns." }] },
]

test("traits are suggested from the Vietnamese skill text and tags, with the skills and the sentence that says so", () => {
  const suggestions = suggestTraits(kit)
  const codes = suggestions.map((suggestion) => suggestion.code)

  assert.deepEqual(codes, ["TRUE_DAMAGE", "PERCENT_HP_DAMAGE", "DASH", "HARD_CC"], "Kept in the fixed trait order")
  const dash = suggestions.find((suggestion) => suggestion.code === "DASH")!
  assert.deepEqual(dash.skillKeys, ["skill-1"])
  assert.equal(dash.detail, "Xung phong (hồi chiêu 6 giây)")
  assert.match(dash.evidence!.text, /Lướt tới/, "The sentence that names the kind of movement is the evidence")
  const control = suggestions.find((suggestion) => suggestion.code === "HARD_CC")!
  assert.deepEqual(control.skillKeys, ["skill-2"], "“cường hóa đánh” is not a petrify and an immunity is no stun")
  assert.equal(control.detail, "Địa chấn (choáng 1 giây, diện rộng)")
  assert.match(suggestions[0]!.evidence!.text, /sát thương chuẩn/)
})

test("a suggested detail writes part of a second with a decimal point, as game numbers are written", () => {
  // The game writes part of a second with a decimal point, like every number in its skill text.
  const [control] = suggestTraits([
    skill("skill-1", "ACTIVE", "Hào hoa", "Gây 100 sát thương vật lý và làm choáng nạn nhân trong 0.75 giây."),
  ]).filter((suggestion) => suggestion.code === "HARD_CC")

  assert.equal(control!.detail, "Hào hoa (choáng 0.75 giây)")
})

test("a control that grows with the skill's rank keeps its range in the detail", () => {
  const [control] = suggestTraits([
    skill("skill-2", "ACTIVE", "Ma lực bóng tối", "Khiêu khích kẻ địch xung quanh trong 1-1.5 giây."),
  ]).filter((suggestion) => suggestion.code === "HARD_CC")

  assert.equal(control!.detail, "Ma lực bóng tối (khiêu khích 1–1.5 giây, diện rộng)")
})

test("suppression is suggested as its own trait, and a skill with it is not listed as hard control too", () => {
  const suggestions = suggestTraits([
    skill("skill-3", "ACTIVE", "Giam cầm", "Áp chế một tướng địch trong 2.5 giây, gây 300 sát thương phép."),
    skill("skill-2", "ACTIVE", "Xiềng xích", "Trói chân kẻ địch 1 giây. Hiệu ứng này không thể bị thanh tẩy."),
    skill("skill-1", "ACTIVE", "Vồ mồi", "Gây 100 sát thương vật lý.", { tags: ["Áp chế"] }),
    skill("passive", "PASSIVE", "Tia sét", "Làm choáng mục tiêu 0.5 giây."),
  ])
  const suppress = suggestions.find((suggestion) => suggestion.code === "SUPPRESS")!
  const hard = suggestions.find((suggestion) => suggestion.code === "HARD_CC")!

  assert.deepEqual(suppress.skillKeys, ["skill-3", "skill-2", "skill-1"], "A stun Purify lifts is no suppression")
  assert.equal(suppress.detail, "Giam cầm (áp chế 2.5 giây); Xiềng xích (trói 1 giây); Vồ mồi (áp chế)")
  assert.deepEqual(hard.skillKeys, ["passive"], "Only the stun Purify lifts")
  assert.equal(hard.detail, "Tia sét (choáng 0.5 giây)")
  assert.equal(
    suggestions.findIndex((suggestion) => suggestion.code === "SUPPRESS"),
    suggestions.findIndex((suggestion) => suggestion.code === "HARD_CC") + 1,
    "Listed right after hard control",
  )
})

test("a kit whose active skills spend no mana is tagged as a whole, naming the resource it spends instead", () => {
  const energy = (value: number, display: string) => ({ energyCost: { value, display } })
  const [noMana] = suggestTraits([
    skill(
      "skill-1-1",
      "ACTIVE",
      "Phi tiêu",
      "Gây 100 sát thương vật lý.",
      energy(0, "<color=#62A2CC>N.lượng: 0</color>"),
    ),
    skill("skill-2-1", "ACTIVE", "Ám khí", "Gây 120 sát thương vật lý.", energy(50, "Nội năng cần: 50")),
  ]).filter((suggestion) => suggestion.code === "NO_MANA")
  const manaKit = suggestTraits([
    skill("skill-1-1", "ACTIVE", "Cầu lửa", "Gây 300 sát thương phép.", energy(80, "N.lượng: 80")),
  ])
  const unpriced = suggestTraits([skill("skill-1-1", "ACTIVE", "Cầu lửa", "Gây 300 sát thương phép.")])

  assert.deepEqual(noMana!.skillKeys, [], "A trait of the whole kit names no skill")
  assert.equal(noMana!.detail, "Dùng nội năng thay năng lượng")
  assert.ok(!manaKit.some((suggestion) => suggestion.code === "NO_MANA"))
  assert.ok(!unpriced.some((suggestion) => suggestion.code === "NO_MANA"), "A kit without costs read says nothing")
})

test("an ultimate with a level 1 cooldown of 20 seconds or less is fast, and one of 0 seconds is a recast", () => {
  const ultimate = (key: string, cooldown: number) =>
    skill(key, "ACTIVE", `Chiêu cuối ${key}`, "Gây 300 sát thương phép.", { cooldown: { value: cooldown } })
  const fast = suggestTraits([ultimate("skill-3-1", 12), ultimate("skill-3-2", 0), ultimate("skill-2-1", 5)]).find(
    (suggestion) => suggestion.code === "FAST_ULTIMATE",
  )
  const slow = suggestTraits([ultimate("skill-3-1", 21)])

  assert.deepEqual(fast!.skillKeys, ["skill-3-1"])
  assert.equal(fast!.detail, "Chiêu cuối skill-3-1 (hồi chiêu 12 giây)")
  assert.ok(!slow.some((suggestion) => suggestion.code === "FAST_ULTIMATE"))
})

test("engages, cooldown resets, summons and form changes are read from the skill text", () => {
  const codes = (description: string) =>
    suggestTraits([skill("skill-1-1", "ACTIVE", "Chiêu", description)]).map((suggestion) => suggestion.code)

  assert.ok(codes("Lao tới vị trí chỉ định và hất tung những kẻ địch trúng chiêu 1 giây.").includes("ENGAGE"))
  assert.ok(!codes("Lao tới vị trí chỉ định và làm choáng mục tiêu 1 giây.").includes("ENGAGE"), "One target")
  assert.ok(codes("Khi hạ gục tướng địch, hồi chiêu của chiêu này được làm mới.").includes("COOLDOWN_RESET"))
  for (const text of [
    "Đánh trúng tướng địch sẽ làm mới chiêu 2.",
    "Hạ hoặc phụ sẽ lập tức làm mới thời gian hồi tất cả các chiêu.",
    "Trúng tướng địch thì lập tức được hồi chiêu Dơi địa ngục.",
    "Nếu tướng địch chết trước khi bị đánh trúng vậy chiêu này sẽ được giảm 80% thời gian hồi chiêu.",
    "Nếu tất cả mục tiêu đều bị hạ gục thì sẽ được giảm hồi chiêu này 70%.",
  ])
    assert.ok(codes(text).includes("COOLDOWN_RESET"), text)
  for (const text of [
    "Khi mục tiêu bị hạ sẽ được hoàn lại 40% thời gian hồi chiêu 2.",
    "Khi kết thúc sẽ nhảy ra khỏi mặt nước và hoàn lại 50% thời gian hồi chiêu.",
    "Hiệu ứng này sẽ được làm mới vào lúc hồi chiêu cuối.",
    "Nhận 20% giảm hồi chiêu.",
  ])
    assert.ok(!codes(text).includes("COOLDOWN_RESET"), text)
  assert.ok(codes("Triệu hồi 2 phân thân chiến đấu cùng bản thân.").includes("SUMMON"))
  assert.ok(codes("Bản thân hóa thân thành rồng, tăng 20% tốc chạy.").includes("FORM_SHIFT"))
  assert.ok(!codes("Biến hình kẻ địch thành gà trong 1 giây.").includes("FORM_SHIFT"), "Turning an enemy is control")
})

test("a heal won by hitting is lifesteal, a heal that needs no hit is a self heal, and a self buff raises damage", () => {
  const suggestions = suggestTraits([
    skill(
      "passive",
      "PASSIVE",
      "Huyết kiếm",
      "Đòn đánh thường hoặc chiêu 1 trúng tướng địch sẽ cộng dồn 1 tầng. Khi đạt đủ 16 tầng sẽ giúp bản thân hồi 3% máu đã mất.",
    ),
    skill(
      "skill-1",
      "ACTIVE",
      "Phi đao",
      "Ném đao gây 200 sát thương vật lý. Sau khi công kích hết các mục tiêu, đao trở về giúp bản thân hồi 6% máu tối đa.",
      { tags: ["Hồi phục"] },
    ),
    skill(
      "skill-2",
      "ACTIVE",
      "Nghỉ ngơi",
      "Sau khi thoát giao tranh, bản thân được hồi 1% máu tối đa mỗi giây. Kẻ địch trúng chiêu bị giảm 50% hiệu quả hồi máu.",
    ),
    skill(
      "skill-3",
      "ACTIVE",
      "Cuồng nộ",
      "Gây 150 sát thương phép diện rộng và cường hóa bản thân giúp tăng 100 công vật lý trong 5 giây.",
    ),
  ])
  const keys = (code: string) => suggestions.find((suggestion) => suggestion.code === code)?.skillKeys

  assert.deepEqual(keys("LIFESTEAL"), ["passive", "skill-1"], "Full stacks built from hits and a heal after hitting")
  assert.deepEqual(keys("SELF_HEAL"), ["skill-2"], "Regeneration out of combat needs no hit; a cut to healing is none")
  assert.deepEqual(keys("SELF_BUFF"), ["skill-3"])
  assert.deepEqual(
    suggestTraits([
      skill("skill-1", "ACTIVE", "Hồi sinh lực", "Hồi 300 máu cho đồng minh và tăng 50 công phép cho đồng đội."),
    ])
      .map((suggestion) => suggestion.code)
      .filter((code) => ["LIFESTEAL", "SELF_BUFF"].includes(code)),
    [],
    "What allies get is neither",
  )
})

test("a dash, a leap and a charge are told apart, and a lunge with a basic attack moves no hero", () => {
  const moves = (description: string, tags: string[] = []) =>
    suggestTraits([skill("skill-1-1", "ACTIVE", "Chiêu", description, { tags })])
      .map((suggestion) => suggestion.code)
      .filter((code) => ["DASH", "LEAP", "CHARGE"].includes(code))

  assert.deepEqual(moves("Airi múa kiếm lướt theo hướng chỉ định."), ["DASH"])
  assert.deepEqual(moves("Ata nhảy xổ đến điểm đã chọn gây 150 sát thương vật lý."), ["LEAP"])
  assert.deepEqual(moves("Sau 1.5 giây hắn phóng xuống vị trí kẻ địch và gây 300 sát thương chuẩn."), ["CHARGE"])
  assert.deepEqual(moves("Arum lướt đến áp chế tướng địch trong 2.5 giây."), ["CHARGE"], "Landing on an enemy")
  assert.deepEqual(moves("Nếu đánh trúng địa hình, Ata sẽ đột kích đến vị trí đó."), ["CHARGE"], "A hooked point")
  assert.deepEqual(moves("Đòn đánh thường kế tiếp đột kích tới mục tiêu và gây thêm 230 sát thương vật lý."), [])
  assert.deepEqual(
    moves("Gây 200 sát thương vật lý.", ["Dịch chuyển"]),
    ["DASH"],
    "The game's tag alone reads as a dash",
  )
})

test("invulnerable is taking no damage, not a revive, and a pull is a trait apart from a knock back", () => {
  const codes = (description: string) =>
    suggestTraits([skill("skill-3-1", "ACTIVE", "Chiêu", description)]).map((suggestion) => suggestion.code)

  const astrid = codes("Astrid tập trung sức mạnh 1 giây được vô địch rồi gây 200 sát thương chuẩn.")
  assert.ok(astrid.includes("INVULNERABLE") && !astrid.includes("REVIVE"))
  assert.ok(codes("Khi sắp bị hạ gục, tướng hồi sinh tại chỗ với 30% máu.").includes("REVIVE"))
  const pull = codes("Kéo kẻ địch về phía bản thân rồi gây 100 sát thương phép.")
  assert.ok(pull.includes("PULL") && !pull.includes("DISPLACE"))
  const push = codes("Đẩy lùi kẻ địch trong phạm vi và gây 100 sát thương phép.")
  assert.ok(push.includes("DISPLACE") && !push.includes("PULL"))
})

test("saved traits keep the fixed order, skills that still exist and written details only", () => {
  const traits = cleanTraits(
    [
      { code: "HARD_CC", skillKeys: ["skill-9", "skill-2"], translations: [{ locale: "vi-VN", detail: "  Choáng  " }] },
      { code: "TRUE_DAMAGE", skillKeys: ["passive"], translations: [{ locale: "en-US", detail: " " }] },
    ],
    kit,
  )

  assert.deepEqual(traits, [
    { code: "TRUE_DAMAGE", skillKeys: ["passive"], translations: [] },
    { code: "HARD_CC", skillKeys: ["skill-2"], translations: [{ locale: "vi-VN", detail: "Choáng" }] },
  ])
  const translated = withTraitDetail(traits[1]!, "en-US", "Stun")
  assert.deepEqual(
    translated.translations.map((text) => text.locale),
    ["vi-VN", "en-US"],
    "Another language keeps the Vietnamese detail",
  )
  assert.deepEqual(withTraitDetail(translated, "vi-VN", "").translations, [{ locale: "en-US", detail: "Stun" }])
})

const ranking: HeroRankingReading = {
  snapshot: {
    code: "vn-2026-11-11",
    regionCode: "VN",
    modeCode: "RANKED_ELITE",
    modeLabel: "Đấu hạng Tinh anh",
    periodLabel: null,
    capturedAt: "2026-11-11T05:00:00Z",
    sourceTimeZone: "Asia/Ho_Chi_Minh",
    heroes: 128,
  },
  entry: {
    heroId: "h",
    heroCode: "test",
    winRate: 51.2,
    pickRate: 3,
    banRate: 1,
    figures: [
      { metric: "DAMAGE_DEALT", value: 98000, rank: 3, of: 128 },
      { metric: "KILLS", value: 1.2, rank: 120, of: 128 },
      { metric: "ASSISTS", value: 4, rank: 60, of: 128 },
    ],
  },
}

test("the notes draft names its sources and leaves out points that do not fit the hero's role", () => {
  const notes = draftHeroNotes({
    traits: [
      {
        code: "HARD_CC",
        skillKeys: ["skill-2"],
        translations: [{ locale: "vi-VN", detail: "Địa chấn (choáng 1 giây)" }],
      },
      { code: "SELF_HEAL", skillKeys: ["passive"], translations: [] },
    ],
    skills: kit,
    roles: ["SUPPORT"],
    ranking,
    survivability: { value: 3, maximum: 10 },
  })

  const strengths = notes.strengths!.split("\n")
  assert.equal(
    strengths[0],
    "Gây nhiều sát thương: 98000 sát thương gây ra mỗi trận, hạng 3/128 ở Đấu hạng Tinh anh ngày 11/11/2026.",
  )
  assert.ok(strengths.includes("Khống chế cứng: Địa chấn (choáng 1 giây)."))
  assert.doesNotMatch(notes.weaknesses!, /Ít hạ gục/, "Few kills is not a weakness of a support")
  assert.match(notes.weaknesses!, /Không có kỹ năng lướt/)
  assert.match(notes.weaknesses!, /Thanh Sinh tồn của game chỉ 3\/10/)
  assert.doesNotMatch(notes.weaknesses!, /lá chắn, hồi máu/, "The hero heals itself")
  assert.equal(notes.counterTips, "Trang bị giảm hồi máu cắt bớt lượng hồi từ Lưỡi hái.")
})

test("the notes draft writes decimal figures with a point and no thousands separator, as the game does", () => {
  const notes = draftHeroNotes({
    traits: [],
    skills: kit,
    roles: ["MAGE"],
    ranking: {
      ...ranking,
      entry: { ...ranking.entry!, figures: [{ metric: "KILLS", value: 1.254, rank: 120, of: 128 }] },
    },
    survivability: { value: 3.5, maximum: 10 },
  })

  assert.match(notes.weaknesses!, /^Ít hạ gục: 1\.25 lần hạ gục mỗi trận,/m)
  assert.match(notes.weaknesses!, /Thanh Sinh tồn của game chỉ 3\.5\/10\./)
})

test("without a confirmed snapshot the draft uses the traits alone", () => {
  const notes = draftHeroNotes({ traits: [], skills: kit, roles: ["MAGE"], ranking: { snapshot: null, entry: null } })

  assert.equal(notes.strengths, null)
  assert.equal(notes.counterTips, null)
  assert.equal(notes.weaknesses!.split("\n").length, 3)
})

async function createView(seed?: HeroRankingReading) {
  const dom = createWindow("http://localhost/hero/test")
  let restoreGlobals = () => {}
  restoreGlobals = installWindow(dom.window)
  const { createRoot } = await import("react-dom/client")
  const { QueryClient, QueryClientProvider } = await import("@tanstack/react-query")
  const { MemoryRouter } = await import("react-router")
  const { HeroEvaluation } = await import("../src/features/publishing/components/assessment/hero-evaluation")
  const { publishingKeys } = await import("@/lib/api/publishing-api")
  const { publicHeroKeys } = await import("@/lib/public-heroes")
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  // The figures come from the ranking reading; the views start with none, as a hero without a confirmed board does.
  client.setQueryData(publishingKeys.rankingReading("hero"), seed ?? { snapshot: null, entry: null })
  client.setQueryData(publicHeroKeys.all, [{ code: "zuka", name: "Zuka" }])
  const root = createRoot(dom.window.document.getElementById("root")!)
  return {
    document: dom.window.document,
    render: (element: (component: typeof HeroEvaluation) => React.ReactElement) =>
      act(async () =>
        root.render(
          <QueryClientProvider client={client}>
            <MemoryRouter>{element(HeroEvaluation)}</MemoryRouter>
          </QueryClientProvider>,
        ),
      ),
    close: async () => {
      await act(async () => root.unmount())
      client.clear()
      restoreGlobals()
      dom.window.close()
    },
  }
}

const content = (traits: Trait[]): Content => ({
  PROFILE: {
    translations: [
      {
        locale: "vi-VN",
        name: "Thử",
        title: null,
        summary: null,
        lore: null,
        strengths: "Gây nhiều sát thương.\nKhống chế cứng.",
        weaknesses: null,
        counterTips: null,
      },
    ],
    roles: ["WARRIOR"],
    sources: [],
  },
  OVERVIEW_RATINGS: null,
  COMBAT_STATS: null,
  SKILLS: { skills: kit, sources: [], traits },
  SKINS: null,
  MEDIA_BINDINGS: null,
})

test("the evaluation shows saved traits and written notes", async () => {
  const view = await createView()
  try {
    await view.render((HeroEvaluation) => (
      <HeroEvaluation
        heroId="hero"
        content={content([
          { code: "DASH", skillKeys: ["skill-1"], translations: [{ locale: "vi-VN", detail: "Xung phong" }] },
        ])}
        locale="vi-VN"
        editable={false}
        busy={false}
      />
    ))
    const text = view.document.body.textContent ?? ""
    assert.match(text, /Di chuyển/)
    assert.match(text, /Có kỹ năng lướt/)
    assert.match(text, /: Xung phong/, "The skills that give the trait are named")
    const items = [...view.document.querySelectorAll("li")].map((item) => item.textContent)
    assert.ok(items.includes("Gây nhiều sát thương."), "Each line of a note reads as one point")
    assert.match(text, /Chưa viết: Điểm yếu, Cách khắc chế\./, "Notes not written yet are named under the cards")
    assert.match(text, /Chưa có bảng đấu hạng đã xác nhận/)
    assert.equal(view.document.querySelector('button[aria-label^="Chỉnh sửa đặc điểm"]'), null)
  } finally {
    await view.close()
  }
})

test("the traits' pencil asks for a draft and opens the editor only once there is one", async () => {
  const view = await createView()
  let made = false
  let asked = 0
  try {
    await view.render((HeroEvaluation) => (
      <HeroEvaluation
        heroId="hero"
        content={content([])}
        locale="vi-VN"
        editable
        busy={false}
        onPrepareDraft={async () => {
          asked++
          return made
        }}
      />
    ))
    const pencil = () => view.document.querySelector<HTMLButtonElement>('button[aria-label="Chỉnh sửa đặc điểm"]')!
    const editing = () => /Lưu đặc điểm/.test(view.document.body.textContent ?? "")
    await act(async () => pencil().click())
    assert.deepEqual([asked, editing()], [1, false])
    made = true
    await act(async () => pencil().click())
    assert.deepEqual([asked, editing()], [2, true])
  } finally {
    await view.close()
  }
})

test("the evaluation shows the ranked figures as the game's board gives them, with where they come from", async () => {
  const view = await createView(ranking)
  try {
    await view.render((HeroEvaluation) => (
      <HeroEvaluation heroId="hero" content={content([])} locale="vi-VN" editable={false} busy={false} />
    ))
    const card = view.document.querySelector('article[aria-label="Số liệu đấu hạng"]')!
    const terms = [...card.querySelectorAll("dl > div")].map((row) => row.textContent)
    assert.deepEqual(terms, [
      "TierT3",
      "Tỷ lệ thắng51,2%",
      "Tỷ lệ chọn3%",
      "Tỷ lệ cấm1%",
      "Sát thương mỗi trận98.000hạng 3/128",
      "Hạ gục1,2hạng 120/128",
      "Hỗ trợ4hạng 60/128",
    ])
    assert.match(card.textContent ?? "", /Đấu hạng Tinh anh.*Máy chủ Việt Nam.*Chụp ngày 11\/11\/2026/)
  } finally {
    await view.close()
  }
})

test("a trait lists each skill once with the note on it, and a skill opens in the skills section", async () => {
  const view = await createView()
  const opened: string[] = []
  try {
    const traits: Trait[] = [
      {
        code: "DASH",
        skillKeys: ["skill-1", "skill-1-enhanced"],
        translations: [{ locale: "vi-VN", detail: "Xung phong (hồi chiêu 6 giây); tốn máu thay năng lượng" }],
      },
    ]
    const enhanced = skill("skill-1-enhanced", "ACTIVE", "Xung phong", "Lướt hai lần.")
    await view.render((HeroEvaluation) => (
      <HeroEvaluation
        heroId="hero"
        content={{ ...content(traits), SKILLS: { skills: [...kit, enhanced], sources: [], traits } }}
        locale="vi-VN"
        editable={false}
        busy={false}
        onOpenSkill={(skillKey) => opened.push(skillKey)}
      />
    ))
    const group = view.document.querySelector('section[aria-label="Di chuyển"]')!
    const chips = [...group.querySelectorAll<HTMLButtonElement>('[aria-label="Chiêu cho đặc điểm"] button')]
    assert.equal(chips.length, 1, "A variant with its skill's name is listed once")
    assert.match(chips[0]!.textContent!, /Xung phong.*hồi chiêu 6 giây/)
    assert.match(group.textContent!, /tốn máu thay năng lượng/, "The part of the note that names no skill stays")
    await act(async () => chips[0]!.click())
    assert.deepEqual(opened, ["skill-1"])
  } finally {
    await view.close()
  }
})

test("checking a suggested trait fills in its skills and detail, and only changes enable saving", async () => {
  const view = await createView()
  try {
    await view.render((HeroEvaluation) => (
      <HeroEvaluation
        heroId="hero"
        revision={{
          id: "rev",
          heroId: "hero",
          rulesetId: "r",
          revisionNo: 2,
          state: "DRAFT",
          version: 4,
          cause: "CONTENT_CORRECTION",
          sections: {} as never,
          publicationSequence: null,
          publishedAt: null,
          sourceRevisionId: null,
          effectiveFromPatchVariantId: null,
        }}
        content={content([])}
        locale="vi-VN"
        editable
        busy={false}
      />
    ))
    assert.match(view.document.body.textContent ?? "", /gợi ý 4 đặc điểm/)
    await act(async () =>
      view.document.querySelector<HTMLButtonElement>('button[aria-label="Chỉnh sửa đặc điểm"]')!.click(),
    )
    const save = () =>
      [...view.document.querySelectorAll<HTMLButtonElement>("button")].find(
        (button) => button.textContent === "Lưu đặc điểm",
      )!
    assert.equal(save().disabled, true, "Nothing changed yet")

    const box = [...view.document.querySelectorAll<HTMLLabelElement>("label")]
      .find((label) => label.textContent?.includes("Khống chế cứng"))!
      .querySelector("input")!
    await act(async () => box.click())
    const detail = [...view.document.querySelectorAll<HTMLInputElement>("input")].find(
      (input) => input.value === "Địa chấn (choáng 1 giây, diện rộng)",
    )
    assert.ok(detail, "The suggested detail is filled in for the editor to check")
    const pressed = view.document.querySelector('[aria-label="Kỹ năng cho Khống chế cứng"] [aria-pressed="true"]')
    assert.match(pressed?.textContent ?? "", /Địa chấn/)
    assert.equal(save().disabled, false)
  } finally {
    await view.close()
  }
})
