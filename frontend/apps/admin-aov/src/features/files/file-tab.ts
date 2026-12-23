const FILE_TABS = ["images", "heroes", "badges", "sources", "storage"] as const
export type FileTab = (typeof FILE_TABS)[number]

/** The part of file management an address asks for; an image link such as `?asset=` opens the public images. */
export function readFileTab(params: URLSearchParams): FileTab {
  const tab = params.get("tab")
  return FILE_TABS.find((item) => item === tab) ?? "images"
}
