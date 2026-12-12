import assert from "node:assert/strict"
import { test } from "node:test"
import { imageResizeMode, resizedImageUrl, sizedImageSources } from "../src/lib/sized-image.ts"

const picture = "https://img.athahub.com/assets/a1/b2.png"

test("a Media picture is asked for at the copy of the next listed width, kept beside it", () => {
  assert.equal(resizedImageUrl(picture, 100, "copies"), "https://img.athahub.com/assets/a1/b2/w128.webp")
  assert.equal(resizedImageUrl(picture, 300, "copies"), "https://img.athahub.com/assets/a1/b2/w384.webp")
})

test("a width beyond the copies asks for the widest copy", () => {
  assert.equal(resizedImageUrl(picture, 5000, "copies"), "https://img.athahub.com/assets/a1/b2/w1536.webp")
})

test("a picture drawn smaller than the narrowest copy shares that copy", () => {
  assert.equal(resizedImageUrl(picture, 20, "copies"), "https://img.athahub.com/assets/a1/b2/w128.webp")
})

test("the sources hold a copy for ordinary screens, one for sharp screens and the full-size picture", () => {
  const sources = sizedImageSources(picture, 90, "copies")
  assert.equal(sources.src, "https://img.athahub.com/assets/a1/b2/w128.webp")
  assert.equal(
    sources.srcSet,
    "https://img.athahub.com/assets/a1/b2/w128.webp 1x, https://img.athahub.com/assets/a1/b2/w256.webp 2x",
  )
  assert.equal(sources.original, picture)
})

test("the large artwork and its sharp copy are the two widest copies", () => {
  const sources = sizedImageSources(picture, 768, "copies")
  assert.match(sources.srcSet ?? "", /\/w768\.webp 1x, .*\/w1536\.webp 2x$/)
})

test("with Cloudflare the picture is asked for through its image transformations", () => {
  assert.equal(
    resizedImageUrl(picture, 100, "cloudflare"),
    "https://img.athahub.com/cdn-cgi/image/width=128,fit=scale-down,format=auto,quality=82,onerror=redirect/assets/a1/b2.png",
  )
  assert.match(resizedImageUrl(picture, 40, "cloudflare"), /width=64,/)
})

test("with resizing off, or for a picture outside Media, the address stays as it is", () => {
  assert.equal(resizedImageUrl(picture, 100, "off"), picture)
  assert.deepEqual(sizedImageSources(picture, 90, "off"), { src: picture })
  assert.equal(resizedImageUrl("/images/mole-logo-v4-160.png", 100, "copies"), "/images/mole-logo-v4-160.png")
  assert.equal(
    resizedImageUrl("https://img.athahub.com/other/x.png", 100, "copies"),
    "https://img.athahub.com/other/x.png",
  )
})

test("the build value names the mode, and anything else leaves resizing off", () => {
  assert.equal(imageResizeMode("copies"), "copies")
  assert.equal(imageResizeMode("cloudflare"), "cloudflare")
  assert.equal(imageResizeMode(""), "off")
  assert.equal(imageResizeMode(undefined), "off")
})
