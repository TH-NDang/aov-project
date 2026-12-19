import type { EntityReference, RichTextNode } from "./entity-rich-text"

/**
 * The names a read text links that `accept` takes, each once, in the order of the text: `chosen` were marked on
 * purpose (`<ref=kind:id>`, as "@" writes them); `found` are names recognized in the words.
 */
export function namedReferences(nodes: readonly RichTextNode[], accept: (entity: EntityReference) => boolean) {
  const chosen: EntityReference[] = []
  const found: EntityReference[] = []
  const seen = new Set<string>()
  const walk = (list: readonly RichTextNode[]) => {
    for (const node of list) {
      if (node.type === "reference") {
        const key = `${node.entity.kind}:${node.entity.id}`
        if (!accept(node.entity) || seen.has(key)) continue
        seen.add(key)
        ;(node.manual ? chosen : found).push(node.entity)
      } else if ("children" in node) walk(node.children)
    }
  }
  walk(nodes)
  return { chosen, found }
}
