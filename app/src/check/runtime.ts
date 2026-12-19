import { readFileSync } from "node:fs";
import { parse } from "yaml";
import { fault } from "../messages.js";
import { asArray, comma, embed, hasKey, isMap, normalizeYaml, rubyInspect } from "../util.js";
import type { SpecError } from "../types.js";

const RUNTIME_FORMAT = "prodstead-app/1";
const UNIT_KINDS = ["service", "worker", "static", "job"];
const DATA_KINDS = ["postgres", "s3", "d1", "r2", "kv"];
const CLOUDFLARE_UNITS = ["worker", "static", "job"];
const CLOUDFLARE_DATA = ["d1", "r2", "kv"];
const AWS_UNITS = ["service"];
const AWS_DATA = ["postgres", "s3"];
const RUNS_ON: Record<string, string[]> = { aws: ["fargate", "ec2"] };

export function validateRuntime(filePath: string): SpecError[] {
  const errors: SpecError[] = [];
  let parsed: unknown;
  try {
    const text = readFileSync(filePath, "utf8");
    if (text.trim() === "") {
      errors.push(fault("runtime.yaml", "runtimeNotMap"));
      return errors;
    }
    parsed = normalizeYaml(parse(text, { schema: "yaml-1.1" }));
  } catch (error) {
    const text = error instanceof Error ? error.message : String(error);
    const message = (text.split(/\r?\n/, 1)[0] ?? text).trim();
    errors.push(fault("runtime.yaml", "runtimeParse", { message }));
    return errors;
  }
  if (!isMap(parsed)) {
    errors.push(fault("runtime.yaml", "runtimeNotMap"));
    return errors;
  }
  const rt = parsed;
  if (rt.format !== RUNTIME_FORMAT) {
    errors.push(fault("runtime.yaml", "runtimeFormat", { format: rubyInspect(rt.format) }));
  }
  const app = isMap(rt.app) ? rt.app : undefined;
  if (!app || embed(app.id).trim() === "") errors.push(fault("runtime.yaml", "runtimeAppId"));
  if (hasKey(rt, "cloud") && hasKey(rt, "clouds")) errors.push(fault("runtime.yaml", "runtimeCloudAndClouds"));

  const providerOf = (raw: unknown): string => (isMap(raw) ? embed(raw.provider) : embed(raw));
  const clouds = (hasKey(rt, "clouds") ? asArray(rt.clouds) : [rt.cloud]).map((item) => providerOf(item)).filter((item) => item !== "");
  if (clouds.length === 0) errors.push(fault("runtime.yaml", "runtimeCloudMissing"));

  const cloudOf = (row: Record<string, unknown>, label: string): string => {
    const named = embed(row.cloud);
    if (named === "" && clouds.length > 1) {
      errors.push(fault("runtime.yaml", "runtimeRowNoCloud", { label, clouds: clouds.join(" and ") }));
    }
    if (named !== "" && !clouds.includes(named)) {
      errors.push(fault("runtime.yaml", "runtimeRowWrongCloud", { label, cloud: named }));
    }
    return named === "" ? (clouds[0] ?? "") : named;
  };

  const units = rt.units;
  if (!Array.isArray(units) || units.length === 0) errors.push(fault("runtime.yaml", "runtimeNoUnits"));
  for (const unit of asArray(units)) {
    if (!isMap(unit)) continue;
    const id = embed(unit.id);
    const kind = embed(unit.kind);
    if (!UNIT_KINDS.includes(kind)) {
      errors.push(fault("runtime.yaml", "runtimeUnitKind", { id, kind, kinds: comma(UNIT_KINDS) }));
    }
    const cloud = cloudOf(unit, `unit ${id}`);
    if (cloud === "cloudflare" && !CLOUDFLARE_UNITS.includes(kind)) {
      errors.push(fault("runtime.yaml", "runtimeUnitCloudflare", { id, kind }));
    }
    if (cloud === "aws" && !AWS_UNITS.includes(kind)) {
      errors.push(fault("runtime.yaml", "runtimeUnitAws", { id, kind }));
    }
    if (kind === "container") errors.push(fault("runtime.yaml", "runtimeContainer", { id }));
    if (kind === "service" && embed(unit.dockerfile) === "" && embed(unit.start_command) === "") {
      errors.push(fault("runtime.yaml", "runtimeServiceStart", { id }));
    }
    const runsOn = embed(unit.runs_on);
    const places = RUNS_ON[cloud];
    if (runsOn !== "" && kind !== "service") {
      errors.push(fault("runtime.yaml", "runtimeRunsOnOnlyService", { id }));
    } else if (kind === "service" && places) {
      const placeList = places.join(" or runs_on: ");
      if (runsOn === "") {
        errors.push(fault("runtime.yaml", "runtimeRunsOnMissing", { id, cloud, places: placeList }));
      }
      if (runsOn !== "" && !places.includes(runsOn)) {
        errors.push(fault("runtime.yaml", "runtimeRunsOnBad", { id, runs_on: runsOn, cloud, places: placeList }));
      }
    }
    if (!embed(unit.path).startsWith("app/")) {
      errors.push(fault(embed(unit.path), "runtimeUnitPath", { id, path: embed(unit.path) }));
    }
  }

  for (const store of asArray(rt.data)) {
    if (!isMap(store)) continue;
    const id = embed(store.id);
    const kind = embed(store.kind);
    if (!DATA_KINDS.includes(kind)) {
      errors.push(fault("runtime.yaml", "runtimeDataKind", { id, kind, kinds: comma(DATA_KINDS) }));
    }
    const cloud = cloudOf(store, `data ${id}`);
    if (cloud === "cloudflare" && !CLOUDFLARE_DATA.includes(kind)) {
      errors.push(fault("runtime.yaml", "runtimeDataCloudflare", { id, kind }));
    }
    if (cloud === "aws" && !AWS_DATA.includes(kind)) {
      errors.push(fault("runtime.yaml", "runtimeDataAws", { id, kind }));
    }
  }

  for (const secret of asArray(rt.secrets)) {
    if (typeof secret !== "string" || !/^[A-Z][A-Z0-9_]*$/.test(secret)) {
      errors.push(fault("runtime.yaml", "runtimeSecret", { secret: rubyInspect(secret) }));
    }
  }
  return errors;
}
