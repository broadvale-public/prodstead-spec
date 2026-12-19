import { readFileSync } from "node:fs";
import { parse } from "yaml";
import { checkMessages } from "../messages.js";
import { asArray, comma, embed, fill, hasKey, isMap, normalizeYaml, rubyInspect } from "../util.js";

const RUNTIME_FORMAT = "prodstead-app/1";
const UNIT_KINDS = ["service", "worker", "static", "job"];
const DATA_KINDS = ["postgres", "s3", "d1", "r2", "kv"];
const CLOUDFLARE_UNITS = ["worker", "static", "job"];
const CLOUDFLARE_DATA = ["d1", "r2", "kv"];
const AWS_UNITS = ["service"];
const AWS_DATA = ["postgres", "s3"];
const RUNS_ON: Record<string, string[]> = { aws: ["fargate", "ec2"] };

export function validateRuntime(filePath: string): string[] {
  const errors: string[] = [];
  let parsed: unknown;
  try {
    const text = readFileSync(filePath, "utf8");
    if (text.trim() === "") {
      errors.push(checkMessages.runtimeNotMap);
      return errors;
    }
    parsed = normalizeYaml(parse(text, { schema: "yaml-1.1" }));
  } catch (error) {
    const text = error instanceof Error ? error.message : String(error);
    const message = (text.split(/\r?\n/, 1)[0] ?? text).trim();
    errors.push(fill(checkMessages.runtimeParse, { message }));
    return errors;
  }
  if (!isMap(parsed)) {
    errors.push(checkMessages.runtimeNotMap);
    return errors;
  }
  const rt = parsed;
  if (rt.format !== RUNTIME_FORMAT) {
    errors.push(fill(checkMessages.runtimeFormat, { format: rubyInspect(rt.format) }));
  }
  const app = isMap(rt.app) ? rt.app : undefined;
  if (!app || embed(app.id).trim() === "") errors.push(checkMessages.runtimeAppId);
  if (hasKey(rt, "cloud") && hasKey(rt, "clouds")) errors.push(checkMessages.runtimeCloudAndClouds);

  const providerOf = (raw: unknown): string => (isMap(raw) ? embed(raw.provider) : embed(raw));
  const clouds = (hasKey(rt, "clouds") ? asArray(rt.clouds) : [rt.cloud]).map((item) => providerOf(item)).filter((item) => item !== "");
  if (clouds.length === 0) errors.push(checkMessages.runtimeCloudMissing);

  const cloudOf = (row: Record<string, unknown>, label: string): string => {
    const named = embed(row.cloud);
    if (named === "" && clouds.length > 1) {
      errors.push(fill(checkMessages.runtimeRowNoCloud, { label, clouds: clouds.join(" and ") }));
    }
    if (named !== "" && !clouds.includes(named)) {
      errors.push(fill(checkMessages.runtimeRowWrongCloud, { label, cloud: named }));
    }
    return named === "" ? (clouds[0] ?? "") : named;
  };

  const units = rt.units;
  if (!Array.isArray(units) || units.length === 0) errors.push(checkMessages.runtimeNoUnits);
  for (const unit of asArray(units)) {
    if (!isMap(unit)) continue;
    const id = embed(unit.id);
    const kind = embed(unit.kind);
    if (!UNIT_KINDS.includes(kind)) {
      errors.push(fill(checkMessages.runtimeUnitKind, { id, kind, kinds: comma(UNIT_KINDS) }));
    }
    const cloud = cloudOf(unit, `unit ${id}`);
    if (cloud === "cloudflare" && !CLOUDFLARE_UNITS.includes(kind)) {
      errors.push(fill(checkMessages.runtimeUnitCloudflare, { id, kind }));
    }
    if (cloud === "aws" && !AWS_UNITS.includes(kind)) {
      errors.push(fill(checkMessages.runtimeUnitAws, { id, kind }));
    }
    if (kind === "container") errors.push(fill(checkMessages.runtimeContainer, { id }));
    if (kind === "service" && embed(unit.dockerfile) === "" && embed(unit.start_command) === "") {
      errors.push(fill(checkMessages.runtimeServiceStart, { id }));
    }
    const runsOn = embed(unit.runs_on);
    const places = RUNS_ON[cloud];
    if (runsOn !== "" && kind !== "service") {
      errors.push(fill(checkMessages.runtimeRunsOnOnlyService, { id }));
    } else if (kind === "service" && places) {
      const placeList = places.join(" or runs_on: ");
      if (runsOn === "") {
        errors.push(fill(checkMessages.runtimeRunsOnMissing, { id, cloud, places: placeList }));
      }
      if (runsOn !== "" && !places.includes(runsOn)) {
        errors.push(fill(checkMessages.runtimeRunsOnBad, { id, runs_on: runsOn, cloud, places: placeList }));
      }
    }
    if (!embed(unit.path).startsWith("app/")) {
      errors.push(fill(checkMessages.runtimeUnitPath, { id, path: embed(unit.path) }));
    }
  }

  for (const store of asArray(rt.data)) {
    if (!isMap(store)) continue;
    const id = embed(store.id);
    const kind = embed(store.kind);
    if (!DATA_KINDS.includes(kind)) {
      errors.push(fill(checkMessages.runtimeDataKind, { id, kind, kinds: comma(DATA_KINDS) }));
    }
    const cloud = cloudOf(store, `data ${id}`);
    if (cloud === "cloudflare" && !CLOUDFLARE_DATA.includes(kind)) {
      errors.push(fill(checkMessages.runtimeDataCloudflare, { id, kind }));
    }
    if (cloud === "aws" && !AWS_DATA.includes(kind)) {
      errors.push(fill(checkMessages.runtimeDataAws, { id, kind }));
    }
  }

  for (const secret of asArray(rt.secrets)) {
    if (typeof secret !== "string" || !/^[A-Z][A-Z0-9_]*$/.test(secret)) {
      errors.push(fill(checkMessages.runtimeSecret, { secret: rubyInspect(secret) }));
    }
  }
  return errors;
}
