import { useQuery } from "@tanstack/react-query"
import { translationApi, translationKeys } from "./translation-api"

/** Which languages each text of each published entry is written in. */
export function useTranslationCoverage() {
  return useQuery({
    queryKey: translationKeys.coverage,
    queryFn: ({ signal }) => translationApi.coverage(signal),
    staleTime: 60_000,
  })
}

/** The interface phrases of the Wiki, Stream and shared library this Admin was built with; loaded on first use. */
export function useUiTextCatalog(enabled: boolean) {
  return useQuery({
    queryKey: translationKeys.uiText,
    queryFn: async () => (await import("virtual:ui-text-catalog")).default,
    enabled,
    staleTime: Infinity,
  })
}
