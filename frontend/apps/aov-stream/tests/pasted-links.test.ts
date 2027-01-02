import assert from "node:assert/strict"
import { test } from "node:test"
import {
  linesOf,
  linkBox,
  linkOf,
  notedLinks,
  pastedLinks,
  readLines,
  spread,
} from "../src/features/community/model/pasted-links.ts"

const A = "https://youtu.be/dQw4w9WgXcQ"
const B = "https://img.test/a.jpg"
const C = "https://www.tiktok.com/@aov/video/1"
const urls = (text: string) => pastedLinks(text).map(({ url }) => url)

test("links come apart whatever stands between them", () => {
  for (const text of [
    `${A}\n${B}\n${C}`,
    `${A}\r\n\r\n  ${B}\t${C}`,
    `${A} ${B} ${C}`,
    `${A},${B},${C}`,
    `${A}, ${B}; ${C}.`,
    `${A};${B}|${C}`,
    `${A} | ${B} | ${C}`,
    `${A}，${B}、${C}`,
    `${A}${B}${C}`,
    `1. ${A}\n2) ${B}\n3.${C}`,
    `- ${A}\n* ${B}\n• ${C}`,
    `"${A}", "${B}", '${C}'`,
    `Ván 7: ${A} ảnh: ${B} (${C})`,
    `[Ván 7](${A}) ![ảnh](${B}) <${C}>`,
    `<a href="${A}">Ván 7</a><img src="${B}"><a href='${C}'>x</a>`,
  ])
    assert.deepEqual(urls(text), [A, B, C], text)
})

test("each link stands once, in the order it came", () => {
  assert.deepEqual(urls(`${B} ${A} ${B}`), [B, A])
  assert.deepEqual(urls("chưa có link nào, hẹn 24/12 ở TP.HCM/Hà Nội v.v."), [])
  assert.deepEqual(urls(""), [])
})

test("two addresses of one video are one link, two moments of it are not", () => {
  assert.deepEqual(urls(`${A} https://www.youtube.com/watch?v=dQw4w9WgXcQ&list=1`), [A])
  assert.equal(urls(`${A} ${A}?t=90`).length, 2)
})

test("what belongs to a link stays with it", () => {
  for (const url of [
    "https://cdn.test/w_300,h_200/a.jpg",
    "https://vi.test/wiki/Gió_(tướng)",
    "https://a.test/?next=https://b.test/x.png",
    "https://web.test/save/https://b.test/x.png",
    "https://vi.test/wiki/Liên_Quân",
    "https://a.test/x.jpg?a=1;b=2",
  ])
    assert.deepEqual(urls(url), [url])
  assert.deepEqual(urls("https://a.test/x.jpg?w=1&amp;h=2"), ["https://a.test/x.jpg?w=1&h=2"])
  assert.deepEqual(urls("HTTPS://img.test/a.jpg"), ["https://img.test/a.jpg"])
})

test("a known address without https gets it, other words with a dot do not", () => {
  assert.deepEqual(urls("youtu.be/dQw4w9WgXcQ, www.facebook.com/watch?v=1 cdn.test/a.webp //img.test/b.png"), [
    "https://youtu.be/dQw4w9WgXcQ",
    "https://www.facebook.com/watch?v=1",
    "https://cdn.test/a.webp",
    "https://img.test/b.png",
  ])
  assert.deepEqual(urls("youtu.be/dQw4w9WgXcQ,youtu.be/aaaaaaaaaaa"), [
    "https://youtu.be/dQw4w9WgXcQ",
    "https://youtu.be/aaaaaaaaaaa",
  ])
  assert.deepEqual(urls("imgur.test/abc"), [])
  assert.equal(linkOf(" imgur.test/abc ")?.url, "https://imgur.test/abc", "a field asks for nothing but a link")
  assert.equal(linkOf("ftp://img.test/b.png"), null)
  assert.equal(linkOf("chưa có"), null)
  for (const half of ["https://", "https://www", "https://www.youtube.com/"]) assert.equal(linkOf(half), null, half)
})

test("a link says what it is, or that it is a guess", () => {
  const kind = (url: string) => pastedLinks(url).map((link) => [link.kind, link.sure])[0]
  assert.deepEqual(kind(A), ["VIDEO", true])
  assert.deepEqual(kind("https://fb.watch/abc/"), ["VIDEO", true])
  assert.deepEqual(kind("https://cdn.test/clip.mp4"), ["VIDEO", true])
  assert.deepEqual(kind("https://img.test/a.JPG?w=2"), ["IMAGE", true])
  assert.deepEqual(kind("https://photos.test/abc"), ["IMAGE", false])
})

test("pasted links fill the field they were pasted into, then fields of their own", () => {
  const rows = [linkBox(A), linkBox(), linkBox()]
  const next = spread(rows, rows[1]!.id, pastedLinks(`${B} ${C}`))
  assert.deepEqual(
    next.rows.map(({ value }) => value),
    [A, B, C],
  )
  assert.equal(next.rows[1]!.id, rows[1]!.id, "the field pasted into stays the same one")
  assert.deepEqual([next.put, next.twice], [2, 0])
})

test("a filled field keeps its link, and one that is here already is left out", () => {
  const rows = [{ ...linkBox(A), caption: "Ván 7" }, linkBox(C)]
  const next = spread(rows, rows[0]!.id, pastedLinks(`${A} ${B}`))
  assert.deepEqual(
    next.rows.map(({ value }) => value),
    [A, B, C],
  )
  assert.equal(next.rows[0]!.caption, "Ván 7")
  assert.deepEqual([next.put, next.twice], [1, 1])
  const none = spread([...rows, linkBox()], rows[0]!.id, pastedLinks(A))
  assert.deepEqual([none.rows.length, none.put, none.twice], [3, 0, 1])
})

test("the words on the line of a lone link are its note", () => {
  const notes = (text: string) => notedLinks(text).map(({ url, caption }) => [url, caption])
  assert.deepEqual(notes(`${A} Ván 7\n${B} - ảnh khán đài\nTop 3: ${C}`), [
    [A, "Ván 7"],
    [B, "ảnh khán đài"],
    [C, "Top 3"],
  ])
  assert.deepEqual(notes(`1. ${A}\n2. Ván 7 | ${B}\n• ${C}`), [
    [A, undefined],
    [B, "Ván 7"],
    [C, undefined],
  ])
  // Words among several links belong to none of them, nor do the marks of Markdown and HTML.
  assert.deepEqual(notes(`hay: ${A}, ${B}\n[Ván 7](${C})`), [
    [A, undefined],
    [B, undefined],
    [C, undefined],
  ])
  assert.deepEqual(notes(`Danh sách\n\n${A}\n${A} lần nữa`), [[A, undefined]])
  assert.equal(notedLinks(`${A} ${"a".repeat(300)}`)[0]?.caption?.length, 200)
})

test("fields turn into lines and back, and stay the same ones", () => {
  const rows = [linkBox(A, "Ván 7"), { ...linkBox("https://photos.test/abc"), kind: "VIDEO" as const }, linkBox("")]
  const text = linesOf(rows)
  assert.equal(text, `${A} Ván 7\nhttps://photos.test/abc`)
  assert.deepEqual(readLines(text, rows).flat(), rows.slice(0, 2))
})

test("a line stands for its links, for what is wrong with it, or for nothing", () => {
  const rows = [linkBox(A), linkBox(C)]
  const lines = readLines(`${A}\n\nchưa có\n${B}, ${C}\nimgur.test/abc ảnh`, rows)
  assert.deepEqual(
    lines.map((line) => line.map(({ value, caption }) => [value, caption])),
    [
      [[A, undefined]],
      [],
      [["chưa có", undefined]],
      [
        [B, undefined],
        [C, undefined],
      ],
      [["imgur.test/abc", "ảnh"]],
    ],
  )
  assert.equal(lines[0]![0]!.id, rows[0]!.id)
  assert.equal(lines[3]![1]!.id, rows[1]!.id)
})

test("the line being typed keeps its field while its link changes", () => {
  const rows = readLines(`${A}\nhttps://img.test/a\n${C}`, []).flat()
  const next = readLines(`${A}\nhttps://img.test/a.j\n${C}`, rows).flat()
  assert.deepEqual(
    next.map(({ id }) => id),
    rows.map(({ id }) => id),
  )
})
