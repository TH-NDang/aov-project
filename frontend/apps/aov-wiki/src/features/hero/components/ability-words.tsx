import { EntityRichText } from "@aov/ui/components/entity-rich-text"
import { createEntityIndex } from "@aov/ui/lib/entity-rich-text"
import { useWikiContext } from "../../../context/wiki-context"

/** Nothing to recognise: the names in an ability's text keep their colour and open no card. */
const NO_ENTITIES = createEntityIndex([], "vi-VN", "vi-VN")

/** An ability's words in the colours the game gives them, to read and never to press (owner, 28/12/2026). */
export function AbilityWords({ children }: { children: string }) {
  const { locale } = useWikiContext()
  if (!children.includes("<")) return children
  return (
    <EntityRichText text={children} index={NO_ENTITIES} locale={locale} autoRecognize={false} context="wiki" marks />
  )
}

export const abilityWords = (value: string) => <AbilityWords>{value}</AbilityWords>
