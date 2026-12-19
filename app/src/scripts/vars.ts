const TOKEN = /\{\{\s*(today[+-]\d+d|[A-Za-z_][A-Za-z0-9_.]*)\s*\}\}/g;
const DATE_TOKEN = /^today(?:[+-]\d+d)?$/;

export function utcToday(now = new Date()): string {
  return now.toISOString().slice(0, 10);
}

export function parseUtcDate(value: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const year = Number(value.slice(0, 4));
  const month = Number(value.slice(5, 7));
  const day = Number(value.slice(8, 10));
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return null;
  return value;
}

export function shiftUtcDate(today: string, days: number): string {
  const parsed = parseUtcDate(today);
  if (parsed === null) throw new Error("today is not a YYYY-MM-DD date");
  const year = Number(parsed.slice(0, 4));
  const month = Number(parsed.slice(5, 7));
  const day = Number(parsed.slice(8, 10));
  const date = new Date(Date.UTC(year, month - 1, day));
  date.setUTCDate(date.getUTCDate() + days);
  const y = String(date.getUTCFullYear()).padStart(4, "0");
  const m = String(date.getUTCMonth() + 1).padStart(2, "0");
  const d = String(date.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function dateForToken(token: string, today: string): string | null {
  if (!DATE_TOKEN.test(token)) return null;
  if (token === "today") return today;
  const sign = token[5] === "+" ? 1 : -1;
  const days = sign * Number(token.slice(6, -1));
  return shiftUtcDate(today, days);
}

// A token that starts with today and is not today, today-Nd or today+Nd.
export function dateFormError(text: string): string | null {
  const re = /\{\{([^{}]*)\}\}/g;
  let match: RegExpExecArray | null;
  while ((match = re.exec(text)) !== null) {
    const token = (match[1] ?? "").trim();
    if (!token.startsWith("today")) continue;
    if (DATE_TOKEN.test(token)) continue;
    return `date value {{${token}}} is not {{today}}, {{today-Nd}} or {{today+Nd}}`;
  }
  return null;
}

export function applyVars(text: string, vars: Map<string, string>, runId: string, today: string): string {
  return text.replace(TOKEN, (_all, name: string) => {
    if (name === "run_id") return runId;
    const date = dateForToken(name, today);
    if (date !== null) return date;
    if (name.startsWith("env.")) {
      const key = name.slice(4);
      const value = process.env[key];
      if (value === undefined || value === "") throw new Error(`environment variable ${key} is not set`);
      return value;
    }
    const value = vars.get(name);
    if (value === undefined) throw new Error(`value ${name} is not set`);
    return value;
  });
}
