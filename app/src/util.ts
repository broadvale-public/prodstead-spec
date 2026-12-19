import type { SpecError } from "./types.js";

// Small helpers that match the Ruby checkers this package replaces.

export function isMap(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value) && !(value instanceof Date);
}

export function hasKey(obj: Record<string, unknown>, key: string): boolean {
  return Object.prototype.hasOwnProperty.call(obj, key);
}

export function asArray(value: unknown): unknown[] {
  if (value === null || value === undefined) return [];
  if (Array.isArray(value)) return value;
  return [value];
}

export function embed(value: unknown): string {
  if (value === null || value === undefined) return "";
  if (typeof value === "string") return value;
  if (typeof value === "boolean") return value ? "true" : "false";
  if (typeof value === "number") return String(value);
  if (value instanceof Date) return dateStamp(value);
  return String(value);
}

export function dateStamp(value: Date): string {
  const y = value.getUTCFullYear();
  const m = String(value.getUTCMonth() + 1).padStart(2, "0");
  const d = String(value.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function blank(value: unknown): boolean {
  if (value === null || value === undefined) return true;
  if (typeof value === "string") return value.trim() === "";
  if (Array.isArray(value) || isMap(value)) return false;
  return embed(value).trim() === "";
}

export function fieldEmpty(value: unknown): boolean {
  if (Array.isArray(value)) return value.length === 0;
  return blank(value);
}

export function rubyToI(value: unknown): number {
  if (typeof value === "number" && Number.isFinite(value)) return Math.trunc(value);
  if (typeof value === "string") {
    const match = /^\s*([+-]?\d+)/.exec(value);
    return match ? Number.parseInt(match[1] ?? "0", 10) : 0;
  }
  return 0;
}

export function rubyInspect(value: unknown): string {
  if (value === null || value === undefined) return "nil";
  if (value === true) return "true";
  if (value === false) return "false";
  if (typeof value === "number") return String(value);
  if (typeof value === "string") return rubyString(value);
  return String(value);
}

function rubyString(value: string): string {
  let out = '"';
  for (let i = 0; i < value.length; i++) {
    const ch = value[i] ?? "";
    const code = value.charCodeAt(i);
    if (ch === "\\") out += "\\\\";
    else if (ch === '"') out += '\\"';
    else if (ch === "\n") out += "\\n";
    else if (ch === "\r") out += "\\r";
    else if (ch === "\t") out += "\\t";
    else if (ch === "\f") out += "\\f";
    else if (ch === "\v") out += "\\v";
    else if (ch === "\b") out += "\\b";
    else if (ch === "\u001b") out += "\\e";
    else if (code < 0x20 || code === 0x7f) out += "\\x" + code.toString(16).padStart(2, "0");
    else out += ch;
  }
  return out + '"';
}

export function fill(template: string, vars: Record<string, string | number> = {}): string {
  return template.replace(/\{([a-z0-9_]+)\}/g, (_all, key: string) => {
    const value = vars[key];
    return value === undefined ? "" : String(value);
  });
}

export function comma(values: readonly string[]): string {
  return values.join(", ");
}

export function relocate(errors: SpecError[], tmp: string): SpecError[] {
  const slash = tmp.endsWith("/") ? tmp : `${tmp}/`;
  const fix = (line: string) => line.split(slash).join("spec/").split(tmp).join("spec");
  return errors.map((error) => ({
    file: fix(error.file),
    code: error.code,
    message: fix(error.message),
  }));
}

export function normalizeYaml(value: unknown): unknown {
  if (value instanceof Date) return dateStamp(value);
  if (Array.isArray(value)) return value.map((item) => normalizeYaml(item));
  if (isMap(value)) {
    const out: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(value)) out[key] = normalizeYaml(item);
    return out;
  }
  return value;
}
