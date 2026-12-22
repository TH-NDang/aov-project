import { foldSearchText } from "@aov/ui/lib/search-text"

/**
 * The short form that stands as a tag beside a whole name, or null where it would only repeat it: there is none, it is
 * the name itself, or it is one of the name's words ("GAM" beside "GAM Esports").
 */
export function nameTag(name: string, short: string | null | undefined) {
  const tag = short?.trim()
  if (!tag) return null
  const folded = foldSearchText(name)
  const own = foldSearchText(tag)
  return folded === own || folded.split(/\s+/).includes(own) ? null : tag
}
