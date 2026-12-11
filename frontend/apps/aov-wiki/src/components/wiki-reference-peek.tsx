import { useState, type ReactNode } from "react"
import { ReferencePeekProvider, type ReferencePeekSettings } from "@aov/ui/components/reference-peek"
import { useWikiAddress } from "../context/wiki-address"
import "./wiki-reference-peek.css"

/*
 * Preview only, until the owner picks one: three ways for the cards of names in a text. `?the=a|b|c` on any address
 * chooses one and the browser keeps it.
 *   a: a plain card beside the name, on a phone too;
 *   b: the plain card beside the name, a sheet from the bottom on a phone;
 *   c: the card in the Wiki's steel frame, a sheet from the bottom on a phone.
 */
const LOOKS = {
  a: { phone: "beside" },
  b: { phone: "sheet" },
  c: { phone: "sheet", look: "wiki-ref-frame" },
} satisfies Record<string, Omit<ReferencePeekSettings, "follow">>
type LookKey = keyof typeof LOOKS
const KEY = "wiki-ref-peek"

function chosenLook(): LookKey {
  const isLook = (value: string | null): value is LookKey => value !== null && value in LOOKS
  try {
    const asked = new URLSearchParams(window.location.search).get("the")
    if (isLook(asked)) {
      window.localStorage.setItem(KEY, asked)
      return asked
    }
    const kept = window.localStorage.getItem(KEY)
    if (isLook(kept)) return kept
  } catch {
    // A browser that keeps nothing shows the first choice.
  }
  return "c"
}

/** Cards of names in a text open their pages through the Wiki's router, so a page opens without loading anew. */
export function WikiReferencePeek({ children }: { children: ReactNode }) {
  const { open } = useWikiAddress()
  const [look] = useState(chosenLook)
  return (
    <ReferencePeekProvider follow={open} {...LOOKS[look]}>
      {children}
    </ReferencePeekProvider>
  )
}
