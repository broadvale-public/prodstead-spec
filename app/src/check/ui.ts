import path from "node:path";
import type { SpecVersion } from "../format.js";
import { loadYaml } from "../load.js";
import { fault } from "../messages.js";
import { asArray, comma, embed, hasKey, isMap, rubyInspect } from "../util.js";
import type { SpecError } from "../types.js";

const HEX_COLOR = /^#[0-9a-fA-F]{6}$/;
const MIN_TEXT_CONTRAST = 4.5;

function channel(value: number): number {
  const c = value / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

function luminance(hex: string): number {
  const body = hex.slice(1);
  const r = Number.parseInt(body.slice(0, 2), 16);
  const g = Number.parseInt(body.slice(2, 4), 16);
  const b = Number.parseInt(body.slice(4, 6), 16);
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

function contrast(a: string, b: string): number {
  const values = [luminance(a), luminance(b)].sort((left, right) => right - left);
  return ((values[0] ?? 0) + 0.05) / ((values[1] ?? 0) + 0.05);
}

export function validateUi(root: string, version: SpecVersion = 1): SpecError[] {
  const errors: SpecError[] = [];
  const ui = loadYaml(path.join(root, "design", "ui.yaml"), errors);
  if (!isMap(ui)) return errors;

  if (ui.kind !== "ui") errors.push(fault("design/ui.yaml", "uiKind", { kind: rubyInspect(ui.kind) }));
  if (version === 1 && ui.stores_done !== false) errors.push(fault("design/ui.yaml", "uiStoresDone"));
  for (const key of ["done", "implemented"]) {
    if (hasKey(ui, key)) errors.push(fault("design/ui.yaml", "uiBuildState", { key }));
  }

  const tokens = isMap(ui.tokens) ? ui.tokens : undefined;
  let colors: Record<string, unknown> = {};
  const rawColors = tokens ? tokens.colors : undefined;
  if (isMap(rawColors) && Object.keys(rawColors).length > 0) {
    colors = rawColors;
    for (const [name, value] of Object.entries(rawColors)) {
      if (!HEX_COLOR.test(embed(value))) {
        errors.push(fault("design/ui.yaml", "uiColor", { name, value: rubyInspect(value) }));
      }
    }
  } else {
    errors.push(fault("design/ui.yaml", "uiNoColors"));
  }

  let dark: Record<string, unknown> = {};
  const rawDark = tokens ? tokens.dark : undefined;
  if (rawDark === undefined) dark = {};
  else if (!isMap(rawDark)) {
    errors.push(fault("design/ui.yaml", "uiDarkNotMap"));
    dark = {};
  } else {
    dark = rawDark;
  }
  for (const [name, value] of Object.entries(dark)) {
    if (!HEX_COLOR.test(embed(value))) errors.push(fault("design/ui.yaml", "uiDarkColor", { name, value: rubyInspect(value) }));
    if (!hasKey(colors, name)) errors.push(fault("design/ui.yaml", "uiDarkNoLight", { name }));
  }
  const themes: Array<{ name: string; values: Record<string, unknown> }> = [{ name: "light", values: colors }];
  if (Object.keys(dark).length > 0) themes.push({ name: "dark", values: { ...colors, ...dark } });

  const fonts = tokens ? tokens.fonts : undefined;
  if (!isMap(fonts) || Object.keys(fonts).length === 0) errors.push(fault("design/ui.yaml", "uiNoFonts"));

  const pairs = ui.text_pairs;
  if (!Array.isArray(pairs) || pairs.length === 0) errors.push(fault("design/ui.yaml", "uiNoPairs"));
  for (const pair of asArray(pairs)) {
    if (!isMap(pair)) continue;
    const text = embed(pair.text);
    const background = embed(pair.background);
    if (!HEX_COLOR.test(embed(colors[text])) || !HEX_COLOR.test(embed(colors[background]))) {
      errors.push(fault("design/ui.yaml", "uiPairToken", { text, background }));
      continue;
    }
    for (const theme of themes) {
      const ratio = contrast(embed(theme.values[text]), embed(theme.values[background]));
      if (ratio >= MIN_TEXT_CONTRAST) continue;
      errors.push(fault("design/ui.yaml", "uiContrast", {
        text,
        background,
        ratio: ratio.toFixed(2),
        theme: theme.name,
        minimum: MIN_TEXT_CONTRAST.toFixed(1),
      }));
    }
  }

  const components = ui.components;
  if (!Array.isArray(components) || components.length === 0) errors.push(fault("design/ui.yaml", "uiNoComponents"));
  const ids: string[] = [];
  for (const component of asArray(components)) {
    if (!isMap(component)) continue;
    for (const key of ["id", "story", "does"]) {
      if (embed(component[key]).trim() === "") {
        errors.push(fault("design/ui.yaml", "uiComponentMissing", { id: embed(component.id), key }));
      }
    }
    ids.push(embed(component.id));
  }
  if (ids.length !== new Set(ids).size) errors.push(fault("design/ui.yaml", "uiDuplicateComponents"));
  if (!Array.isArray(ui.rules) || ui.rules.length === 0) errors.push(fault("design/ui.yaml", "uiNoRules"));
  asArray(ui.rules).forEach((rule, index) => {
    if (typeof rule !== "string" || rule.trim() === "") {
      errors.push(fault("design/ui.yaml", "uiRuleNotText", { index: index + 1 }));
    }
  });

  const designErrors: SpecError[] = [];
  const design = loadYaml(path.join(root, "design", "design.yaml"), designErrors);
  if (!isMap(design)) return errors;

  for (const screen of asArray(design.screens)) {
    if (!isMap(screen)) continue;
    const sid = embed(screen.id);
    if (embed(screen.layout).trim() === "") errors.push(fault("design/ui.yaml", "screenMissingLayout", { id: sid }));
    const used = screen.components;
    if (!Array.isArray(used) || used.length === 0) {
      errors.push(fault("design/ui.yaml", "screenNoComponents", { id: sid }));
      continue;
    }
    for (const name of used) {
      if (!ids.includes(embed(name))) errors.push(fault("design/ui.yaml", "screenUnknownComponent", { id: sid, name: embed(name) }));
    }
  }

  const contract = isMap(design.contract) ? design.contract : undefined;
  const actions = asArray(contract ? contract.actions : undefined).map((action) => (isMap(action) ? embed(action.name) : ""));
  const dangerous = ui.dangerous_actions;
  if (!Array.isArray(dangerous) || dangerous.length === 0) errors.push(fault("design/ui.yaml", "uiNoDangerous"));
  for (const name of asArray(dangerous)) {
    if (!actions.includes(embed(name))) errors.push(fault("design/ui.yaml", "dangerousNotAction", { name: embed(name) }));
  }
  if (ids.includes("confirm_action")) {
    const danger = asArray(dangerous).map((item) => embed(item));
    for (const screen of asArray(design.screens)) {
      if (!isMap(screen)) continue;
      const shown: string[] = [];
      for (const name of asArray(screen.actions).map((item) => embed(item))) {
        if (danger.includes(name) && !shown.includes(name)) shown.push(name);
      }
      if (shown.length === 0) continue;
      const used = asArray(screen.components).map((item) => embed(item));
      if (!used.includes("confirm_action")) {
        errors.push(fault("design/ui.yaml", "screenNeedsConfirm", { id: embed(screen.id), actions: comma(shown) }));
      }
    }
  }
  return errors;
}
