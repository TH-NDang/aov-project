import { readFile } from "node:fs/promises"
import path from "node:path"

/** A page of a site as Caddy looks for it: its own file, else the one for addresses without a file. */
export async function pageFile(siteDir: string, pathname: string) {
  const own = path.resolve(siteDir, `.${decodeURIComponent(pathname)}`, "index.html")
  const inside = own.startsWith(path.resolve(siteDir) + path.sep)
  return (inside && (await readFile(own, "utf8").catch(() => null))) || readFile(path.join(siteDir, "200.html"), "utf8")
}
