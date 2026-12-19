export function applyVars(text: string, vars: Map<string, string>, runId: string): string {
  return text.replace(/\{\{\s*([A-Za-z_][A-Za-z0-9_.]*)\s*\}\}/g, (_all, name: string) => {
    if (name === "run_id") return runId;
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
