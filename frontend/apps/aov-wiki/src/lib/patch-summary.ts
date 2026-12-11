import { parseChangeSummary } from "./wiki-change-format.ts"

/** A line of an imported update that names the page it was checked against, followed by a remark for its editors. */
const CHECKED_AGAINST = /^Nguồn đối chiếu:\s*(https:\/\/\S+)/i

/**
 * An update's own summary, read like the notes of its entries. An imported update can also hold a single line that
 * gives the page its notes were checked against and what is left for editors to verify: readers get the page as the
 * source, and the remark stays out of their way, on the list as on the update's page.
 */
export function releaseSummary(summary: string | null | undefined) {
  const parsed = parseChangeSummary(summary)
  let source = parsed.source
  const text = parsed.text
    .split("\n")
    .filter((line) => {
      const checked = CHECKED_AGAINST.exec(line)
      if (checked) source ??= checked[1]
      return !checked
    })
    .join("\n")
  return { text, source }
}
