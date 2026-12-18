/**
 * Centralized Cloudflare R2 download & asset URL configuration for the website.
 * Uses local `/downloads/EtellyAI.Windows.exe` in dev when NEXT_PUBLIC_R2_BASE_URL is unset.
 * Once your Cloudflare R2 bucket & custom domain are live, set:
 *   NEXT_PUBLIC_R2_BASE_URL=https://downloads.yourdomain.com
 */
export const R2_DUMMY_PLACEHOLDER_URL = "https://updates.etelly-placeholder.r2.dev";

export function getR2BaseUrl(): string {
  const configured = (process.env.NEXT_PUBLIC_R2_BASE_URL || "").trim().replace(/\/+$/, "");
  return configured;
}

export function getWindowsDownloadUrl(): string {
  const r2 = getR2BaseUrl();
  if (!r2) return "/downloads/EtellyAI.Windows.exe";
  return `${r2}/windows/latest/EtellyAI.Windows.exe`;
}

export function getWindowsManifestUrl(): string {
  const r2 = getR2BaseUrl() || R2_DUMMY_PLACEHOLDER_URL;
  return `${r2}/windows/latest.json`;
}

export function getR2AssetUrl(assetPath: string): string {
  const clean = assetPath.startsWith("/") ? assetPath : `/${assetPath}`;
  const r2 = getR2BaseUrl();
  return r2 ? `${r2}/assets${clean}` : clean;
}
