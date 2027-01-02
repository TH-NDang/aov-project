/**
 * Where a public site answers, without a slash at its end so that a path can follow. Local navigation keeps to the
 * current host, including LAN and IPv6 addresses.
 */
export function publicSiteUrl(configuredUrl: string | undefined, port: number, currentOrigin: string): string {
  const target = new URL(configuredUrl?.trim() || currentOrigin, currentOrigin)
  if (!configuredUrl?.trim()) target.port = String(port)
  return target.href.replace(/\/$/, "")
}
