import assert from "node:assert/strict"
import test from "node:test"
import { publicSiteUrl } from "../src/lib/public-site-url.ts"

test("a path can follow the address of a public site", () => {
  assert.equal(publicSiteUrl("http://localhost:5174", 5174, "http://localhost:5173"), "http://localhost:5174")
  assert.equal(publicSiteUrl("https://example.com/stream/", 5174, "https://example.com"), "https://example.com/stream")
  assert.equal(publicSiteUrl("/stream", 5174, "https://example.com"), "https://example.com/stream")
})

test("without a configured address the site answers on the current host at its own port", () => {
  assert.equal(publicSiteUrl(undefined, 5174, "http://192.168.1.4:5173"), "http://192.168.1.4:5174")
  assert.equal(publicSiteUrl("  ", 5173, "http://[::1]:5174"), "http://[::1]:5173")
})
