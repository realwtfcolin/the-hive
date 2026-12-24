// V1.8.3: which files are pictures and how large one may be to be shown. Shared with the window, so no node imports.
export const MAX_PICTURE_BYTES = 12 * 1024 * 1024;

export const PICTURE_TYPES: Record<string, string> = {
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif', '.webp': 'image/webp',
  '.bmp': 'image/bmp', '.ico': 'image/x-icon', '.svg': 'image/svg+xml',
};
