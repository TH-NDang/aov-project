/** What the feedback form of the Wiki wrote, read back into its parts. */
export interface FeedbackText {
  /** What it is about, as the page names it; empty when it is about a page as a whole, or was written freely. */
  target: string
  /** The entry it is about, as the Wiki keys it: `aoi/skill2`, `items/1101`. */
  identity?: string
  /** The page it was written on. */
  path?: string
  /** Each text to change with its new wording; a note goes without a label. */
  changes: { label?: string; text: string }[]
}

/** The titles of the form when it is about the page itself. */
const PAGE_TITLES = ["Góp ý trang này", "Page feedback"]
const DETAIL = /^(Revision|Patch) \S+$/

/**
 * The form writes a head (what it is about, its key, the revision, the page, the patch, one a line), an empty line, then
 * each change as its label over its new wording. Anything else is a message somebody wrote by hand.
 */
export function readFeedback(message: string): FeedbackText {
  const [head = "", ...blocks] = message.trim().split(/\n{2,}/)
  const [title = "", ...lines] = head.split("\n").filter((line) => !DETAIL.test(line))
  const path = lines.find((line) => line.startsWith("/"))
  if (!path || !blocks.length) return { target: "", changes: [{ text: message.trim() }] }
  if (PAGE_TITLES.includes(title)) return { target: "", path, changes: [{ text: blocks.join("\n\n") }] }

  const changes: FeedbackText["changes"] = []
  for (const block of blocks) {
    const cut = block.indexOf("\n")
    const last = changes.at(-1)
    // A wording of several paragraphs goes on without a label of its own.
    if (cut > 0) changes.push({ label: block.slice(0, cut), text: block.slice(cut + 1) })
    else if (last) last.text += `\n\n${block}`
    else changes.push({ text: block })
  }
  return { target: title, identity: lines.find((line) => line !== path), path, changes }
}

const ITEM_KINDS = ["items", "spells", "arcana", "enchantments"]

/** Where the entry is edited in Admin; `heroOf` finds the hero behind a code. */
export function editorOf(
  { identity }: FeedbackText,
  heroOf: (code: string) => { id: string } | undefined,
): string | undefined {
  const [kind = "", key = ""] = identity?.split("/") ?? []
  if (kind === "terms") return `/terminology?term=${encodeURIComponent(key)}`
  if (ITEM_KINDS.includes(kind)) return `/${kind}?item=${encodeURIComponent(key)}`
  const hero = heroOf(kind)
  return hero && `/hero/${hero.id}`
}
