// The browser's own title box: a `title` given to an element of the page rather than to a component. The Wiki names
// marks, icon buttons and names cut short on its own tip card (src/components/wiki-tip.tsx) instead.

/** Elements whose `title` names them for screen readers and draws no box, so they keep it. */
const NAMED_BY_TITLE = new Set(["iframe"])

/** How many `title` attributes the file gives to elements of the page. */
export function nativeTitleCount(text: string): number {
  let count = 0
  for (const tag of text.matchAll(/<([a-z][\w-]*)(?=[\s/>])/g)) {
    if (NAMED_BY_TITLE.has(tag[1]!)) continue
    if (attributesOf(text, tag.index! + tag[0].length).includes("title")) count++
  }
  return count
}

/** The names of the attributes of the opening tag that goes on at `from`, skipping what is inside braces and quotes. */
function attributesOf(text: string, from: number): string[] {
  const names: string[] = []
  let depth = 0
  let quote = ""
  for (let at = from; at < text.length; at++) {
    const char = text[at]!
    if (quote) {
      if (char === quote) quote = ""
      continue
    }
    if (char === '"' || char === "'" || char === "`") quote = char
    else if (char === "{") depth++
    else if (char === "}") depth--
    else if (depth === 0 && char === ">") return names
    else if (depth === 0 && /[\s]/.test(text[at - 1]!) && /[A-Za-z]/.test(char)) {
      const name = /^[\w:-]+/.exec(text.slice(at))![0]
      names.push(name)
      at += name.length - 1
    }
  }
  return names
}

export const NATIVE_TITLE_HINT =
  "Name it with WikiTip (src/components/wiki-tip.tsx): `cut` for a name that may be cut short, `title`/`line` for a " +
  "mark or an icon button. The browser's plain box is not used in the Wiki."
