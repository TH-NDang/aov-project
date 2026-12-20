/**
 * Bars pinned under the compact header stick at --wiki-sticky-top, and that line moves to the top of the screen while
 * the header is tucked away only on elements marked `data-under-header` (wiki-header.css). A bar that sticks at the
 * line without the mark keeps the header's height above it, an empty band where the header was.
 */
export const UNDER_HEADER_HINT =
  "Mark the element `data-under-header`: it sticks at --wiki-sticky-top, which only moves up with the tucked " +
  "header on marked elements (wiki-header.css)."

const STICKY_TOP = /(?:^|[;{\s])top:\s*var\(--wiki-sticky-top\b/

/** The classes whose rule sticks them at --wiki-sticky-top: the first class of the last part of each selector. */
export function stickyTopClasses(css: string): string[] {
  const plain = css.replace(/\/\*[\s\S]*?\*\//g, "")
  return [...plain.matchAll(/([^{}]+)\{([^{}]*)\}/g)].flatMap(([, selectors, body]) => {
    if (!STICKY_TOP.test(body!)) return []
    return selectors!.split(",").flatMap((selector) => {
      const last =
        selector
          .trim()
          .split(/\s*[\s>+~]\s*/)
          .pop() ?? ""
      const name = /\.([\w-]+)/.exec(last)?.[1]
      return name ? [name] : []
    })
  })
}

/** The opening tag around `at`: from its `<` to the `>` that closes it outside any `{…}`. */
function openingTag(text: string, at: number) {
  let start = at
  while (start > 0 && !(text[start] === "<" && /[A-Za-z]/.test(text[start + 1] ?? ""))) start -= 1
  let depth = 0
  for (let end = start + 1; end < text.length; end += 1) {
    const char = text[end]
    if (char === "{") depth += 1
    else if (char === "}") depth -= 1
    else if (char === ">" && depth === 0) return text.slice(start, end + 1)
  }
  return text.slice(start)
}

/** Each element of a script given one of `classes` without `data-under-header`, as `:<line> <class>`. */
export function unmarkedStickyBars(text: string, classes: ReadonlySet<string>): string[] {
  return [...text.matchAll(/className=(\{|")/g)].flatMap((match) => {
    const from = match.index! + match[0].length
    const value = match[1] === '"' ? text.slice(from, text.indexOf('"', from)) : openingTag(text, match.index!)
    const words = value.match(/[\w-]+/g) ?? []
    const named = words.find((word) => classes.has(word))
    if (!named || openingTag(text, match.index!).includes("data-under-header")) return []
    return [`:${text.slice(0, match.index).split("\n").length} ${named}`]
  })
}
