import { hasKey, embed, isMap } from "./util.js";

export const FORMAT_V1 = "prodstead-spec/1";
export const FORMAT_V2 = "prodstead-spec/2";

export type SpecVersion = 1 | 2;

export type FormatRead = { version: SpecVersion } | { unknown: string };

// A spec with no format key is the format from before this one.
export function formatOf(doc: unknown): FormatRead {
  if (!isMap(doc) || !hasKey(doc, "format")) return { version: 1 };
  const value = embed(doc.format).trim();
  if (value === "" || value === FORMAT_V1) return { version: 1 };
  if (value === FORMAT_V2) return { version: 2 };
  return { unknown: value };
}
