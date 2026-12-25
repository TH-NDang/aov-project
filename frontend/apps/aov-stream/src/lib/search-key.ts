import { foldSearchText } from "@aov/ui/lib/search-text"

/** A text as searches compare it: folded, punctuation between words read as a space (the server's search_key). */
export function searchKey(text: string) {
  return foldSearchText(text)
    .replace(/[-_.·:/()|]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
}
