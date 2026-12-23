import { useEffect, useState } from "react"
import { SearchField } from "@/components/search-field"
import { useSearchParam } from "@/hooks/use-search-param"

/** Looks for a video by its title or its link; the address follows once the typing pauses. */
export function VideoSearch() {
  const [query, setQuery] = useSearchParam("q")
  const [text, setText] = useState(query)
  useEffect(() => {
    if (text.trim() === query) return
    const timer = setTimeout(() => setQuery(text.trim()), 250)
    return () => clearTimeout(timer)
  }, [text, query, setQuery])
  return (
    <SearchField
      shortcut
      className="vdp-search"
      label="Tìm theo tiêu đề hoặc liên kết"
      placeholder="Tìm video…"
      value={text}
      onChange={setText}
    />
  )
}
