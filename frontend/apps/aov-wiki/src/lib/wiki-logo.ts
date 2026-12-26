/**
 * The Wiki's logo. The header, the footer, the dead-end pages, structured data and every picture drawn for a shared
 * link take it from here, so a new logo is a new file under public/ and a change of these two paths. index.html (the
 * tab's icon) and wiki.css cannot import it; `pnpm lint` checks that they name the same file.
 */
export const WIKI_LOGO = {
  /** 160 pixels square, for the page. */
  small: "/images/mole-logo-v4-160.png",
  /** The full-size square, for structured data and drawn pictures. */
  large: "/images/mole-logo-v4.png",
} as const
