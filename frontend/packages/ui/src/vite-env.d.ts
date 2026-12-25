/** What the apps' builds hand to the shared code; `vite/client` in each app declares the same `env`. */
interface ImportMetaEnv {
  readonly VITE_IMAGE_RESIZE?: string
}
interface ImportMeta {
  readonly env: ImportMetaEnv
}
