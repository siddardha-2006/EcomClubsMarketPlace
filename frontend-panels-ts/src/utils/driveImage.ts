import type React from 'react';

export function extractGoogleDriveFileId(rawUrl: string): string | null {
  try {
    const parsed = new URL(rawUrl.trim());
    const host = parsed.hostname.toLowerCase();

    if (host.includes('drive.google.com')) {
      const fileMatch = parsed.pathname.match(/\/file\/d\/([a-zA-Z0-9_-]{10,})/);
      if (fileMatch) return fileMatch[1];

      const dMatch = parsed.pathname.match(/\/d\/([a-zA-Z0-9_-]{10,})/);
      if (dMatch) return dMatch[1];

      const idParam = parsed.searchParams.get('id');
      if (idParam && /^[a-zA-Z0-9_-]{10,}$/.test(idParam)) {
        return idParam;
      }
    }

    if (host === 'lh3.googleusercontent.com') {
      const lhMatch = parsed.pathname.match(/^\/d\/([a-zA-Z0-9_-]{10,})/);
      if (lhMatch) return lhMatch[1];
    }

    return null;
  } catch {
    return null;
  }
}

export interface NormalizeResult {
  ok: true;
  url: string;
  isDrive: boolean;
}

export interface NormalizeError {
  ok: false;
  error: string;
}

/**
 * Normalizes a Google Drive file share link (or direct HTTPS image URL)
 * into a browser-embeddable image URL.
 */
export function normalizeImageUrl(rawInput: string): NormalizeResult | NormalizeError {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return { ok: false, error: 'Image link cannot be empty.' };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { ok: false, error: `Invalid URL: "${trimmed}"` };
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return { ok: false, error: 'Image links must start with https:// or http://.' };
  }

  const host = parsed.hostname.toLowerCase();
  if (host.includes('drive.google.com')) {
    if (parsed.pathname.includes('/folders/')) {
      return {
        ok: false,
        error: 'Google Drive folder links are not supported. Paste individual file share links instead.',
      };
    }

    const fileId = extractGoogleDriveFileId(trimmed);
    if (!fileId) {
      return {
        ok: false,
        error: 'Could not find a Google Drive file ID in that link. Use Share → Copy link on the image file.',
      };
    }

    return {
      ok: true,
      url: `https://drive.google.com/thumbnail?id=${fileId}&sz=w1200`,
      isDrive: true,
    };
  }

  const lhId = extractGoogleDriveFileId(trimmed);
  if (lhId) {
    return {
      ok: true,
      url: `https://drive.google.com/thumbnail?id=${lhId}&sz=w1200`,
      isDrive: true,
    };
  }

  return { ok: true, url: trimmed, isDrive: false };
}

/**
 * Falls back from drive.google.com/thumbnail to lh3.googleusercontent.com/d/<id>
 * if the primary Drive endpoint is blocked or fails to load.
 */
export function handleDriveImageError(event: React.SyntheticEvent<HTMLImageElement>): void {
  const img = event.currentTarget;
  if (img.dataset.driveFallbackTried === '1') {
    return;
  }
  const fileId = extractGoogleDriveFileId(img.src);
  if (fileId) {
    img.dataset.driveFallbackTried = '1';
    img.src = `https://lh3.googleusercontent.com/d/${fileId}`;
  }
}
