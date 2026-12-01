export type PersistedLut = {
  id: string;
  name: string;
  format: "cube" | "3dl";
  category?: string;
  source: string;
  createdAt: number;
  threeDlDepth?: 8 | 10 | 12 | 16;
};

export function isPersistedLut(value: unknown): value is PersistedLut {
  if (!value || typeof value !== "object") return false;
  const entry = value as Partial<PersistedLut>;
  return typeof entry.id === "string" && entry.id.length > 0 &&
    typeof entry.name === "string" && typeof entry.source === "string" &&
    (entry.format === "cube" || entry.format === "3dl") &&
    typeof entry.createdAt === "number" && Number.isFinite(entry.createdAt) && entry.createdAt >= 0 &&
    (entry.category === undefined || typeof entry.category === "string") &&
    (entry.threeDlDepth === undefined || (entry.format === "3dl" && [8,10,12,16].includes(entry.threeDlDepth)));
}

/** Reads for mutation must never silently drop invalid or duplicate records. */
export function decodePersistedLuts(raw: string | null, strict: boolean): PersistedLut[] {
  try {
    const parsed: unknown = JSON.parse(raw ?? "[]");
    if (!Array.isArray(parsed)) throw new Error("Invalid LUT library");
    const seen = new Set<string>();
    const records: PersistedLut[] = [];
    for (const entry of parsed) {
      if (!isPersistedLut(entry) || seen.has(entry.id)) {
        if (strict) throw new Error("Invalid LUT record");
        continue;
      }
      seen.add(entry.id);
      records.push(entry);
    }
    return records;
  } catch (error) {
    if (strict) throw error;
    return [];
  }
}
