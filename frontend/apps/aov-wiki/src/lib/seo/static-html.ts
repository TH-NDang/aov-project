/** The few pieces of markup the static pages are written with; every text that goes in is escaped here. */

export const escapeHtml = (value: string) =>
  value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;")

export const unescapeHtml = (value: string) =>
  value
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&")

export const link = (href: string, text: string) => `<a href="${escapeHtml(href)}">${escapeHtml(text)}</a>`

export const list = (rows: readonly string[]) =>
  rows.length ? `<ul>${rows.map((row) => `<li>${row}</li>`).join("")}</ul>` : ""

export const paragraph = (text: string | null | undefined) => (text ? `<p>${escapeHtml(text)}</p>` : "")

/** A linked name with what follows it in a list, when there is something. */
export const described = (label: string, text: string | null | undefined) =>
  text ? `${label}: ${escapeHtml(text)}` : label

/** A heading of the given level, two to six; its content is markup already. */
export const heading = (level: number, content: string) => {
  const tag = `h${Math.min(Math.max(level, 2), 6)}`
  return `<${tag}>${content}</${tag}>`
}

/** A calendar day, written for readers and kept machine-readable. */
export const time = (day: string, text: string) => `<time datetime="${escapeHtml(day)}">${escapeHtml(text)}</time>`
