export type ScriptSave = {
  name: string;
  json?: string;
  header?: string;
  match?: string;
};

export type HttpStep = {
  method: string;
  path: string;
  url: string;
  headers: Record<string, string>;
  body?: string;
  timeout_ms?: number;
  save: ScriptSave[];
  action: string;
  text: string;
  into: string;
};

export type JsonAssert = {
  path: string;
  op: "equals" | "over" | "under" | "missing" | "exists";
  value?: string | number | boolean;
};

export type DurationAssert = {
  sends: number;
  percentile: number;
  over_ms: number;
};

export type ScriptAssert = {
  contains?: string;
  lacks?: string;
  status?: number[];
  json?: JsonAssert;
  duration?: DurationAssert;
};

export type ScriptFile = {
  caseId: string;
  hash: string;
  kind: string;
  steps: HttpStep[];
  assert: ScriptAssert;
};

export type HttpResult = {
  status: number;
  headers: Record<string, string>;
  body: string;
  error?: string;
  answered?: boolean;
};
