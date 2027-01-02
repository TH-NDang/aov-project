import { notedLinks, pastedLinks, type PastedLink } from "./pasted-links"

/** What was copied, as far as links go; `file` when it is a picture itself and no link to one. */
export type CopiedLinks = { links: PastedLink[]; file: boolean }

/** The links in what is being pasted into a field. */
export function pastedFrom(data: DataTransfer): CopiedLinks {
  return copied(data.getData("text/plain"), data.getData("text/html"), data.files.length > 0)
}

/** Whether the browser lets a page ask for what was copied. */
export const canReadClipboard = () => typeof navigator !== "undefined" && !!navigator.clipboard?.readText

/** The links in what was copied. Throws when the reader or the browser does not let the page look. */
export async function readClipboardLinks(): Promise<CopiedLinks> {
  const { clipboard } = navigator
  if (!clipboard.read) return copied(await clipboard.readText(), "", false)
  let plain = ""
  let html = ""
  let file = false
  for (const item of await clipboard.read()) {
    if (item.types.includes("text/plain")) plain += `\n${await (await item.getType("text/plain")).text()}`
    if (item.types.includes("text/html")) html += await (await item.getType("text/html")).text()
    file ||= item.types.some((type) => type.startsWith("image/"))
  }
  return copied(plain, html, file)
}

/** A picture copied off a page, and names that lead somewhere, say their address only in the HTML beside the words. */
function copied(plain: string, html: string, file: boolean): CopiedLinks {
  const links = notedLinks(plain)
  if (links.length || !html) return { links, file: file && !links.length }
  const page = new DOMParser().parseFromString(html, "text/html")
  const addresses = [...page.querySelectorAll("a[href], img[src], video[src], source[src], iframe[src]")]
    // A picture that leads somewhere was copied for the picture.
    .filter((element) => !(element instanceof HTMLAnchorElement && element.querySelector("img, video")))
    .map((element) => element.getAttribute("href") ?? element.getAttribute("src"))
  const found = pastedLinks(addresses.join("\n"))
  return { links: found, file: file && !found.length }
}
