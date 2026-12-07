import type { GalleryAlbum } from "./types";

export type GalleryFilter = "all" | "image" | "video";

export function gallerySelection(albums: GalleryAlbum[], albumKey: string | null, filter: GalleryFilter) {
  return albums.filter(album => albumKey === null || album.key === albumKey)
    .flatMap(album => album.items).filter(item => filter === "all" || item.kind === filter);
}

export function galleryIndex(count: number, index: number): number {
  return count ? Math.min(Math.max(0,index),count-1) : 0;
}

/** Google Drive preview links are HTML players rather than direct video files. */
export function isDrivePreview(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" && parsed.hostname === "drive.google.com" && /^\/file\/d\/[\w-]+\/preview\/?$/.test(parsed.pathname);
  } catch { return false; }
}
