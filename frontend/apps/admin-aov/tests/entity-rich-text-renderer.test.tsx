import assert from "node:assert/strict"
import { test } from "node:test"
import { act } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import type { EntityReference } from "@aov/ui/lib/entity-rich-text"
import { createWindow, flush, installWindow, parseHtml, waitFor } from "./fixtures/dom"

const entity: EntityReference = {
  id: "hero-1",
  kind: "hero",
  translations: [{ locale: "vi-VN", name: "Lữ Bố", aliases: [], description: "Chiến binh <script>alert(1)</script>" }],
  destinations: { admin: "/hero/hero-1", wiki: "/heroes/lu-bo" },
  icon: "/images/lu-bo.png",
  display: { color: "#dd3344", underline: true, showIcon: true },
}

async function verifyAllowlistedFormatting() {
  const { EntityRichText } = await import("@aov/ui/components/entity-rich-text")
  const render = (text: string, autoRecognize = true) =>
    parseHtml(
      renderToStaticMarkup(
        <EntityRichText text={text} entities={[entity]} locale="vi-VN" context="admin" autoRecognize={autoRecognize} />,
      ),
    )
  const name = entity.translations[0]!.name
  const nested = render(`<b><i><color=#2563eb><ref=hero:hero-1>${name}</ref></color></i></b>`, false)
  assert.equal(nested.querySelectorAll('strong > em > span > [role="button"]').length, 1)
  assert.equal(nested.querySelector('[role="button"]')?.textContent, name)
  assert.equal(nested.querySelector<HTMLElement>('[role="button"]')?.style.color, "rgb(37, 99, 235)")
  assert.equal(nested.querySelector<HTMLElement>('[role="button"]')?.style.fontWeight, "inherit")
  assert.equal(nested.querySelector<HTMLElement>('[role="button"]')?.style.fontStyle, "inherit")
  assert.equal(nested.querySelectorAll("button button, a a").length, 0)

  const inherited = render(`<color=#12ab34><b><i>${name}</i></b></color>`)
  assert.equal(inherited.querySelector<HTMLElement>('strong > em > [role="button"]')?.style.color, "rgb(18, 171, 52)")
  const automatic = render(`<b>${name}</b> <i>${name}</i>`)
  assert.equal(automatic.querySelectorAll('strong > [role="button"]').length, 1)
  assert.equal(automatic.querySelectorAll('em > [role="button"]').length, 0)
  assert.equal(automatic.querySelector("em")?.textContent, name)
  const every = parseHtml(
    renderToStaticMarkup(
      <EntityRichText
        text={`<b>${name}</b> <i>${name}</i>`}
        entities={[entity]}
        locale="vi-VN"
        context="admin"
        firstOccurrenceOnly={false}
      />,
    ),
  )
  assert.equal(every.querySelectorAll('strong > [role="button"], em > [role="button"]').length, 2)
  const noauto = render(`<noauto><b>${name}</b> <i>${name}</i></noauto>`)
  assert.equal(noauto.querySelectorAll("strong, em").length, 2)
  assert.equal(noauto.querySelectorAll('[role="button"]').length, 0)
  assert.equal(noauto.body.textContent, `${name} ${name}`)

  const unsafe = render('<b onclick="alert(1)">bad</b> <i style="color:red">bad</i> <script>alert(1)</script>')
  assert.equal(unsafe.querySelectorAll("strong, em, script, [onclick], [style]").length, 0)
  assert.ok(unsafe.body.textContent?.includes('<b onclick="alert(1)">'))
  const unclosed = render(`<b><i>${name}</i>`)
  assert.equal(unclosed.querySelectorAll("strong, em, button").length, 0)
  assert.equal(unclosed.body.textContent, `<b><i>${name}</i>`)

  const airi = { ...entity, translations: [{ ...entity.translations[0]!, name: "Airi" }] }
  const equipment: EntityReference = {
    id: "phi-tieu",
    kind: "item",
    icon: "/images/phi-tieu.png",
    translations: [{ locale: "vi-VN", name: "Phi Tiêu", aliases: [], description: "Trang bị" }],
  }
  const projectile = parseHtml(
    renderToStaticMarkup(
      <EntityRichText
        text={"Airi ném phi tiêu; trang bị <ref=item:phi-tieu>Phi Tiêu</ref>."}
        entities={[airi, equipment]}
        locale="vi-VN"
        context="admin"
      />,
    ),
  )
  assert.equal(projectile.querySelectorAll('[aria-label="Tướng: Airi"]').length, 1)
  assert.equal(projectile.querySelectorAll('[aria-label="Trang bị: Phi Tiêu"]').length, 1)
  assert.equal(projectile.querySelectorAll('img[src="/images/phi-tieu.png"]').length, 1)
  assert.ok(projectile.body.textContent?.includes("Airi ném phi tiêu"))
}

test("entity rich text renders safely and supports focus, keyboard, touch and route contexts", async () => {
  const dom = createWindow()
  let restoreGlobals = () => {}
  restoreGlobals = installWindow(dom.window, {
    requestAnimationFrame: (callback: FrameRequestCallback) => setTimeout(() => callback(0), 0),
    cancelAnimationFrame: clearTimeout,
    ResizeObserver: class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  })
  const { EntityRichText } = await import("@aov/ui/components/entity-rich-text")
  const { createRoot } = await import("react-dom/client")
  const root = createRoot(dom.window.document.getElementById("root")!)
  const document = dom.window.document
  const mount = async (context: "admin" | "wiki" = "admin", locale = "vi-VN", entities = [entity]) =>
    act(async () => {
      root.render(<EntityRichText text="Lữ Bố" entities={entities} locale={locale} context={context} />)
    })
  try {
    await verifyAllowlistedFormatting()
    const markup = renderToStaticMarkup(
      <EntityRichText
        text={"<script>alert(1)</script> <color=#ff0000>safe</color> Lữ Bố"}
        entities={[entity]}
        locale="vi-VN"
        context="admin"
      />,
    )
    assert.ok(markup.includes("&lt;script&gt;"))
    assert.ok(!markup.includes("<script>"))
    const manualColor = renderToStaticMarkup(
      <EntityRichText
        text={`<color=#2563eb>${entity.translations[0]!.name}</color>`}
        entities={[entity]}
        locale="vi-VN"
        context="admin"
      />,
    )
    assert.equal(parseHtml(manualColor).querySelector<HTMLElement>('[role="button"]')?.style.color, "rgb(37, 99, 235)")
    assert.match(markup, /color:#ff0000/)
    assert.match(markup, /alt=""/)
    assert.match(markup, /aria-label="Tướng: Lữ Bố"/)
    assert.equal(parseHtml(markup).querySelector("a a"), null)

    await mount()
    let trigger = document.querySelector<HTMLElement>('[role="button"]')!
    await act(async () => trigger.dispatchEvent(new dom.window.MouseEvent("pointerover", { bubbles: true })))
    await flush()
    assert.ok(document.querySelector('[role="dialog"]'), "Pointer hover opens the card")
    await act(async () => {
      trigger.dispatchEvent(new dom.window.MouseEvent("pointerout", { bubbles: true, relatedTarget: document.body }))
    })
    await waitFor(() => !document.querySelector('[role="dialog"]'), "Pointer leave closes an unfocused card")
    await act(async () => trigger.focus())
    await flush()
    assert.ok(document.querySelector('[role="dialog"]'))
    assert.equal(document.querySelector("script"), null)
    assert.ok(document.body.textContent?.includes("Chiến binh <script>alert(1)</script>"))
    assert.equal(document.querySelector("a")?.getAttribute("href"), "/hero/hero-1")
    assert.equal(document.querySelector("a a"), null)
    await act(async () => document.querySelector<HTMLAnchorElement>("a")!.focus())
    await flush()
    assert.ok(document.querySelector('[role="dialog"]'), "Card remains available when focusing its link")
    await act(async () =>
      document.activeElement!.dispatchEvent(new dom.window.KeyboardEvent("keydown", { key: "Escape", bubbles: true })),
    )
    await flush()
    assert.equal(document.querySelector('[role="dialog"]'), null)

    await mount("wiki", "en-US")
    trigger = document.querySelector<HTMLElement>('[role="button"]')!
    await act(async () => trigger.click())
    await flush()
    assert.equal(document.querySelector("a")?.getAttribute("href"), "/heroes/lu-bo")
    assert.ok(document.body.textContent?.includes("Shown in vi-VN"), "The Wiki card speaks the page language")
    assert.ok(document.querySelector('[role="dialog"]'), "Click opens the card without requiring hover")

    await mount("admin", "en-US")
    trigger = document.querySelector<HTMLElement>('[role="button"]')!
    await act(async () => trigger.click())
    await flush()
    assert.ok(
      document.body.textContent?.includes("Ngôn ngữ dự phòng: vi-VN"),
      "Admin keeps its own language while it shows English content",
    )

    const described = {
      ...entity,
      translations: [
        {
          ...entity.translations[0]!,
          description: `<b><i>Formatted</i></b> <color=#12ab34>Color</color> <ref=hero:hero-2>Ally</ref> <ref=hero:hero-1>Self</ref> ${entity.translations[0]!.name} <script>alert(1)</script>`,
        },
      ],
    }
    const ally = { ...entity, id: "hero-2", translations: [{ ...entity.translations[0]!, name: "Ally hero" }] }
    await mount("admin", "vi-VN", [described, ally])
    await act(async () => document.querySelector<HTMLElement>('[role="button"]')!.click())
    await flush()
    const description = document.querySelector<HTMLParagraphElement>('[role="dialog"] p')!
    assert.equal(description.querySelector("strong > em")?.textContent, "Formatted")
    assert.equal(description.querySelector("span")?.style.color, "rgb(18, 171, 52)")
    assert.ok(description.textContent?.includes(`Ally Self ${entity.translations[0]!.name}`))
    assert.ok(!description.textContent?.includes("<ref="))
    assert.ok(!description.textContent?.includes("<b>"))
    assert.ok(description.textContent?.includes("<script>alert(1)</script>"))
    assert.equal(description.querySelectorAll("button, a, script").length, 0)
    assert.deepEqual(
      [...description.querySelectorAll('[role="button"]')].map((mention) => mention.textContent),
      ["Ally"],
      "Only an entry other than the card's own, linked on purpose, can be opened from the description",
    )
    assert.equal(document.querySelectorAll('[role="dialog"]').length, 1)
    const close = document.querySelector<HTMLButtonElement>(
      `[aria-label="Đóng thông tin ${entity.translations[0]!.name}"]`,
    )!
    await act(async () => close.click())
    await flush()
    assert.equal(document.querySelector('[role="dialog"]'), null, "Touch users can explicitly close the card")

    let iconLoads = 0
    const resolveIcon = async () => {
      iconLoads++
      return "http://localhost:9000/hero-head.png"
    }
    await act(async () =>
      root.render(
        <EntityRichText
          text="Lữ Bố"
          entities={[{ ...entity, icon: null, iconAssetId: "head-asset" }]}
          locale="vi-VN"
          context="admin"
          resolveIcon={resolveIcon}
        />,
      ),
    )
    await flush()
    const image = document.querySelector<HTMLImageElement>('img[src="http://localhost:9000/hero-head.png"]')!
    assert.ok(image, "Matched hero mentions resolve actual uploaded head assets lazily")
    assert.equal(iconLoads, 1)
    await act(async () => image.dispatchEvent(new dom.window.Event("error")))
    assert.ok(
      document.querySelector('[data-slot="entity-icon-placeholder"]'),
      "Broken images keep a recognizable fallback",
    )

    const unsafe = {
      ...entity,
      icon: "https://example.com/image.svg",
      display: { color: "red;background:url(javascript:alert(1))" },
      destinations: { admin: "javascript:alert(1)" },
    }
    await mount("admin", "vi-VN", [unsafe])
    await act(async () => document.querySelector<HTMLElement>('[role="button"]')!.click())
    await flush()
    assert.equal(document.querySelector("a")?.getAttribute("href"), "/hero/hero-1")
    assert.equal(document.querySelector("img"), null)
    assert.ok(!document.body.innerHTML.includes("javascript:"))
    assert.ok(!document.body.innerHTML.includes("background:url"))
    for (const icon of [
      "//evil.test/icon.png",
      "data:image/png;base64,AA",
      "http://evil.test/icon.png",
      "/\\evil.test/icon.png",
      "/image%252esvg",
    ]) {
      const result = renderToStaticMarkup(
        <EntityRichText text="Lữ Bố" entities={[{ ...entity, icon }]} locale="vi-VN" context="admin" />,
      )
      assert.equal(parseHtml(result).querySelector("img"), null)
    }
    const disabled = renderToStaticMarkup(
      <EntityRichText text="Lữ Bố" entities={[entity]} locale="vi-VN" context="admin" autoRecognize={false} />,
    )
    assert.equal(parseHtml(disabled).querySelector('[role="button"]'), null)
    const manual = renderToStaticMarkup(
      <EntityRichText
        text="<ref=hero:hero-1>Tên hiển thị</ref> <ref=hero:missing>Không tồn tại</ref>"
        entities={[entity]}
        locale="vi-VN"
        context="admin"
        autoRecognize={false}
      />,
    )
    const manualDocument = parseHtml(manual)
    assert.equal(manualDocument.querySelectorAll('[role="button"]').length, 1)
    assert.equal(manualDocument.querySelector('[role="button"]')?.textContent, "Tên hiển thị")
    assert.ok(manualDocument.body.textContent?.includes("Không tồn tại"))
    assert.equal(manualDocument.querySelectorAll("a").length, 0)
    const malformedColor = renderToStaticMarkup(
      <EntityRichText
        text={"<color=red;background:url(javascript:alert(1))>text</color> <img src=x onerror=alert(1)>"}
        locale="vi-VN"
        context="admin"
      />,
    )
    const malformedDocument = parseHtml(malformedColor)
    assert.equal(malformedDocument.querySelectorAll("img, [style]").length, 0)
  } finally {
    await act(async () => root.unmount())
    await flush()
    dom.window.close()
    restoreGlobals()
  }
})

test("game text only recognizes the game by itself and never turns a number into a name", async () => {
  const { createEntityIndex, parseRichText } = await import("@aov/ui/lib/entity-rich-text")
  const entity = (kind: "team" | "term", id: string, name: string, aliases: string[]): EntityReference => ({
    id,
    kind,
    autoMatch: true,
    translations: [{ locale: "vi-VN", name, aliases, description: "" }],
  })
  const entities = [entity("team", "one-hundred", "1Hundred", ["100"]), entity("term", "giap", "Giáp", [])]
  const labels = (scope: "game" | "all", text: string) =>
    parseRichText(text, createEntityIndex(entities, "vi-VN", "vi-VN", { scope }), { autoRecognize: true }).flatMap(
      (node) => (node.type === "reference" ? [node.label] : []),
    )
  assert.deepEqual(labels("game", "Gây 100% Giáp cho 1Hundred"), ["Giáp"])
  assert.deepEqual(labels("all", "Gây 100% Giáp cho 1Hundred"), ["Giáp", "1Hundred"])
  const explicit = parseRichText("Đội <ref=team:one-hundred>100</ref>", createEntityIndex(entities, "vi-VN", "vi-VN"), {
    autoRecognize: true,
  }).flatMap((node) => (node.type === "reference" ? [node.label] : []))
  assert.deepEqual(explicit, ["100"])
})

/** The glossary's own shape: a term whose explanation names an item, and an item whose effect names the term back. */
const critChance: EntityReference = {
  id: "ti-le-chi-mang",
  kind: "term",
  translations: [
    {
      locale: "vi-VN",
      name: "Tỷ lệ chí mạng",
      aliases: [],
      description: "Có thêm từ <ref=item:thanh-kiem>Thánh kiếm</ref>.",
    },
  ],
}
const claves: EntityReference = {
  id: "thanh-kiem",
  kind: "item",
  translations: [
    {
      locale: "vi-VN",
      name: "Thánh kiếm",
      aliases: [],
      description: "Tăng <ref=term:ti-le-chi-mang>tỷ lệ chí mạng</ref>.",
    },
  ],
  destinations: { wiki: "/vi/trang-bi/thanh-kiem" },
}

async function openCard(
  run: (page: { document: Document; press: (target: Element) => Promise<void> }) => Promise<void>,
) {
  const dom = createWindow()
  const restoreGlobals = installWindow(dom.window, {
    requestAnimationFrame: (callback: FrameRequestCallback) => setTimeout(() => callback(0), 0),
    cancelAnimationFrame: clearTimeout,
    ResizeObserver: class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  })
  const { EntityRichText } = await import("@aov/ui/components/entity-rich-text")
  const { createRoot } = await import("react-dom/client")
  const root = createRoot(dom.window.document.getElementById("root")!)
  const document = dom.window.document as unknown as Document
  const press = async (target: Element) => {
    await act(async () => (target as HTMLElement).click())
    await flush()
  }
  try {
    await act(async () =>
      root.render(
        <EntityRichText text="Tỷ lệ chí mạng" entities={[critChance, claves]} locale="vi-VN" context="wiki" />,
      ),
    )
    await press(document.querySelector('[role="button"]')!)
    await run({ document, press })
  } finally {
    await act(async () => root.unmount())
    await flush()
    dom.window.close()
    restoreGlobals()
  }
}

const card = (document: Document) => document.querySelector('[role="dialog"]')!
const cardTitle = (document: Document) =>
  document.getElementById(card(document).getAttribute("aria-labelledby")!)?.textContent

test("an item named in a term's card opens in the same card, with the link to its page", async () => {
  await openCard(async ({ document, press }) => {
    await press(card(document).querySelector('[data-reference="item:thanh-kiem"]')!)
    assert.equal(document.querySelectorAll('[role="dialog"]').length, 1)
    assert.equal(cardTitle(document), "Thánh kiếm")
    assert.equal(card(document).querySelector("a")?.getAttribute("href"), "/vi/trang-bi/thanh-kiem")
    assert.equal(document.activeElement?.getAttribute("aria-label"), "Mô tả Thánh kiếm", "The new text is read next")
  })
})

test("the way back in a card returns to the entry it came from, at the name that was pressed", async () => {
  await openCard(async ({ document, press }) => {
    await press(card(document).querySelector('[data-reference="item:thanh-kiem"]')!)
    await press(card(document).querySelector('[aria-label="Quay lại Tỷ lệ chí mạng"]')!)
    assert.equal(cardTitle(document), "Tỷ lệ chí mạng")
    assert.equal(document.activeElement?.getAttribute("data-reference"), "item:thanh-kiem")
    assert.equal(card(document).querySelector('[aria-label^="Quay lại"]'), null)
  })
})

test("a name that leads back to an entry already opened returns to it instead of adding a step", async () => {
  await openCard(async ({ document, press }) => {
    await press(card(document).querySelector('[data-reference="item:thanh-kiem"]')!)
    await press(card(document).querySelector('[data-reference="term:ti-le-chi-mang"]')!)
    assert.equal(cardTitle(document), "Tỷ lệ chí mạng")
    assert.equal(card(document).querySelector('[aria-label^="Quay lại"]'), null)
  })
})
