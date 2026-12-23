import { validateRichTextSettings, type RichTextSettings } from "@aov/ui/lib/entity-rich-text"
import { starterGlossary } from "./starter-glossary"
import { backendRequest } from "@/app/auth/session"
import { validateReferenceDocument, type ReferenceSettingsDocument } from "@aov/ui/lib/reference-settings"

export const defaultSettings: RichTextSettings = {
  schemaVersion: 1,
  autoRecognize: true,
  fallbackLocale: "vi-VN",
  entities: starterGlossary,
}
export function createReferenceSettingsApi(request = backendRequest) {
  return {
    load: async () => validateReferenceDocument(await request<ReferenceSettingsDocument>("/admin/reference-settings")),
    save: async (settings: RichTextSettings, expectedVersion: number) =>
      validateReferenceDocument(
        await request<ReferenceSettingsDocument>("/admin/reference-settings", {
          method: "PUT",
          body: JSON.stringify({ expectedVersion, settings: validateRichTextSettings(settings) }),
        }),
      ),
  }
}
const loadSettings = () => createReferenceSettingsApi().load()
export const referenceSettingsKeys = { all: ["rich-text-settings"] as const }
export const referenceSettingsQuery = {
  queryKey: referenceSettingsKeys.all,
  queryFn: loadSettings,
  retry: false,
  staleTime: 60000,
}
export const saveSettings = (settings: RichTextSettings, expectedVersion: number) =>
  createReferenceSettingsApi().save(settings, expectedVersion)
