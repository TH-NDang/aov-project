import { EntityRichText } from "@aov/ui/components/entity-rich-text"
import { useWikiContext } from "../../../context/wiki-context"
import { useWikiReferences } from "../../../lib/use-wiki-references"

/** A description from the armory with the names it mentions as links, as the armory's own pages show it. */
export function BuildRichText({ text }: { text: string }) {
  const scope = useWikiContext()
  const references = useWikiReferences(scope)
  return (
    <EntityRichText
      text={text}
      entities={references.data?.entities}
      locale={scope.locale}
      fallbackLocale={references.data?.fallbackLocale}
      autoRecognize={references.data?.autoRecognize ?? false}
      context="wiki"
    />
  )
}
