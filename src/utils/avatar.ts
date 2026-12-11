/** Returns true for legacy image hosts that serve a placeholder graphic with HTTP 200. */
export function isInvalidAvatarUrl(uri: string | null | undefined): boolean {
  if (!uri?.trim()) return true;

  return /(?:^|\/\/)(?:[^/@]+\.)*postimg\.cc(?:[:/?#]|$)/i.test(uri.trim());
}
