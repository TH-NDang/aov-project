import assert from "node:assert/strict"
import test from "node:test"

import { SHARE_TARGETS, shareTargetUrl } from "../src/lib/share-targets.ts"

const link = { url: "https://athahub.com/vi/kho/trang-bi/kiem-truy-hon?x=1&y=2", title: "Kiếm Truy hồn & co" }

test("every network's address carries the whole link, escaped, once", () => {
  for (const target of SHARE_TARGETS) {
    const address = shareTargetUrl(target, link)
    const carried = [...new URL(address).searchParams.values()].filter((value) => value.includes(link.url))
    assert.equal(carried.length, 1, target)
    assert.ok(!address.includes("?x=1&y=2"), `${target} leaves the link's own query unescaped`)
  }
})

test("networks that take words get the page's title beside the link", () => {
  const { searchParams } = new URL(shareTargetUrl("x", link))
  assert.deepEqual([searchParams.get("text"), searchParams.get("url")], [link.title, link.url])
  assert.equal(new URL(shareTargetUrl("reddit", link)).searchParams.get("title"), link.title)
  assert.equal(new URL(shareTargetUrl("whatsapp", link)).searchParams.get("text"), `${link.title} ${link.url}`)
})

test("Facebook reads the page's preview from the link alone", () => {
  const { origin, pathname, searchParams } = new URL(shareTargetUrl("facebook", link))
  assert.equal(`${origin}${pathname}`, "https://www.facebook.com/sharer/sharer.php")
  assert.deepEqual([...searchParams.keys()], ["u"])
})

test("an email names the page in its subject and holds the link in its body", () => {
  const address = shareTargetUrl("email", link)
  assert.ok(address.startsWith("mailto:?"))
  const fields = new URLSearchParams(address.slice("mailto:?".length))
  assert.deepEqual([fields.get("subject"), fields.get("body")], [link.title, link.url])
})
