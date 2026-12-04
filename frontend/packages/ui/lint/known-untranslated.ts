// Interface words that had no English when the rule came, counted per file under src. Each count is lowered as its
// file gets its English; `pnpm lint` fails on a file over its count and on a count above what the file has now, so
// the list only shrinks. Admin's translation page lists the phrases themselves.
export const knownUntranslated: Record<string, number> = {
  "components/entity-reference-input.tsx": 3,
  "components/entity-rich-text-editor.tsx": 5,
  "components/public-account-security.tsx": 2,
  "components/rich-text-blocks.tsx": 16,
  "components/rich-text-color-palette.tsx": 9,
  "components/rich-text-editor/reference-suggestions.tsx": 1,
  "components/rich-text-editor/rich-text-toolbar.tsx": 32,
  "components/rich-text-editor/selection-format-bar.tsx": 17,
  "components/rich-text-editor/use-editor-history.ts": 1,
  "components/warehouse/arcana-cards.tsx": 4,
  "components/warehouse/arcana-filters.tsx": 2,
  "components/warehouse/item-recipe.tsx": 3,
  "components/warehouse/item-shop/shop-column.tsx": 1,
  "components/warehouse/spell-cards.tsx": 3,
  "lib/country-references.ts": 2,
  "lib/entity-rich-text.ts": 24,
  "lib/item-description.ts": 1,
  "lib/item-graph.ts": 3,
  "lib/patch-value.ts": 6,
  "lib/resource-media-sources.ts": 6,
  "lib/rich-text-blocks.ts": 8,
  "lib/skill-kit.ts": 1,
  "lib/skill-rank-values.ts": 13,
}
