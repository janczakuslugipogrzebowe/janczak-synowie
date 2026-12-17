/** Existing SEO keys scope identical images to one block. Keep their inherited ALT consistent. */
export function consistentImageAlts<T extends { imageUrl?: string; imageAlt?: string }>(entries: T[]): T[] {
  const alts = new Map<string, string>();
  for (const entry of entries) {
    if (entry.imageUrl && entry.imageAlt?.trim() && !alts.has(entry.imageUrl)) {
      alts.set(entry.imageUrl, entry.imageAlt);
    }
  }
  return entries.map((entry) =>
    entry.imageUrl && alts.has(entry.imageUrl) ? { ...entry, imageAlt: alts.get(entry.imageUrl) } : entry,
  );
}
