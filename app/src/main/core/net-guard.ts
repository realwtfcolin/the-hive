// The Hive makes ZERO network requests. Anything that is not a local file, data or devtools URL is cancelled.
export function isAllowedUrl(url: string): boolean {
  return /^(file:|data:|blob:|devtools:|chrome-extension:)/i.test(url);
}

export const blocked: string[] = [];

export function recordBlocked(url: string): void {
  if (blocked.length < 100) blocked.push(url);
}
