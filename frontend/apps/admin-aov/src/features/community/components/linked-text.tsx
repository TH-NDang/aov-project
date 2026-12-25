import { addressPattern, trimAddress } from "@aov/ui/lib/reference-names"
import "./linked-text.css"

/** The web addresses written in a text, without the punctuation around them. */
export const addressesIn = (text: string) =>
  [...text.matchAll(addressPattern)]
    .map(([address]) => trimAddress(address))
    .filter((address) => !address.includes("@"))

/** A text as it was typed, with its web addresses to open: they are what a claim is checked against. */
export function LinkedText({ text }: { text: string }) {
  const parts: { text: string; href?: string }[] = []
  let read = 0
  for (const match of text.matchAll(addressPattern)) {
    const address = trimAddress(match[0])
    if (address.includes("@")) continue
    parts.push({ text: text.slice(read, match.index) })
    parts.push({ text: address, href: /^https?:/i.test(address) ? address : `https://${address}` })
    read = match.index + address.length
  }
  parts.push({ text: text.slice(read) })
  return (
    <p className="lkt type-body">
      {parts.map((part, index) =>
        part.href ? (
          <a key={index} href={part.href} target="_blank" rel="noreferrer nofollow">
            {part.text}
          </a>
        ) : (
          part.text
        ),
      )}
    </p>
  )
}
