import assert from "node:assert/strict"
import { test } from "node:test"
import { arrivedByLink, type ArrivalSigns } from "../src/lib/arrival.ts"

const phone: ArrivalSigns = {
  navigation: "navigate",
  referrer: "",
  own: ["https://wiki.example.test", "https://stream.example.test"],
  userAgent: "Mozilla/5.0 (Linux; Android 15) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36",
  automated: false,
}
const arrives = (signs: Partial<ArrivalSigns>) => arrivedByLink({ ...phone, ...signs })

test("a page opened from a chat app, another site or a pasted address counts as a sent link", () => {
  for (const referrer of [
    "",
    "https://l.facebook.com/",
    "https://www.youtube.com/watch?v=1",
    "https://mail.google.com/",
    "https://chat.google.com/",
    "android-app://com.facebook.orca/",
  ])
    assert.equal(arrives({ referrer }), true, referrer)
})

test("a result of a search engine keeps the language the engine chose", () => {
  for (const referrer of [
    "https://www.google.com/",
    "https://www.google.co.id/",
    "https://google.com.vn/",
    "https://www.bing.com/",
    "https://tw.search.yahoo.com/",
    "https://duckduckgo.com/",
    "https://coccoc.com/",
    "android-app://com.google.android.googlequicksearchbox/",
  ])
    assert.equal(arrives({ referrer }), false, referrer)
})

test("a link of this site or of Stream keeps the language of its address", () => {
  assert.equal(arrives({ referrer: "https://wiki.example.test/en/heroes" }), false)
  assert.equal(arrives({ referrer: "https://stream.example.test/posts/1" }), false)
})

test("a reload or a step back leaves the page as it was", () => {
  assert.equal(arrives({ navigation: "reload" }), false)
  assert.equal(arrives({ navigation: "back_forward" }), false)
  assert.equal(arrives({ navigation: undefined }), false)
})

test("a crawler, a preview bot or a driven browser gets every language at its own address", () => {
  assert.equal(arrives({ automated: true }), false)
  for (const userAgent of [
    "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)",
    "facebookexternalhit/1.1",
    "Mozilla/5.0 HeadlessChrome/131.0",
  ])
    assert.equal(arrives({ userAgent }), false, userAgent)
})
