import path from "node:path";
import type { SpecVersion } from "../format.js";
import { loadYaml } from "../load.js";
import { fault } from "../messages.js";
import { asArray, embed, hasKey, isMap, rubyInspect } from "../util.js";
import type { SpecError } from "../types.js";

export function validateArchitecture(root: string, version: SpecVersion = 1, prodstead = false): SpecError[] {
  const errors: SpecError[] = [];
  const doc = loadYaml(path.join(root, "design", "architecture.yaml"), errors);
  if (!isMap(doc)) return errors;

  if (doc.kind !== "architecture") errors.push(fault("design/architecture.yaml", "archKind", { kind: rubyInspect(doc.kind) }));
  if (doc.stage !== "software_architecture") errors.push(fault("design/architecture.yaml", "archStage", { stage: rubyInspect(doc.stage) }));
  if (embed(doc.milestone).trim() === "") errors.push(fault("design/architecture.yaml", "archMissingMilestone"));
  if (version === 1 && doc.stores_done !== false) errors.push(fault("design/architecture.yaml", "archStoresDone"));
  for (const key of ["done", "implemented"]) {
    if (hasKey(doc, key)) errors.push(fault("design/architecture.yaml", "archBuildState", { key }));
  }
  if (!Array.isArray(doc.covers) || doc.covers.length === 0) errors.push(fault("design/architecture.yaml", "archCoversEmpty"));

  const components = doc.components;
  if (!Array.isArray(components) || components.length === 0) errors.push(fault("design/architecture.yaml", "archNoComponents"));
  for (const component of asArray(components)) {
    if (!isMap(component)) continue;
    if (embed(component.id).trim() === "") errors.push(fault("design/architecture.yaml", "componentMissingId"));
  }

  const data = isMap(doc.data) ? doc.data : undefined;
  const tables = data ? data.tables : undefined;
  if (!Array.isArray(tables) || tables.length === 0) errors.push(fault("design/architecture.yaml", "archNoTables"));
  for (const table of asArray(tables)) {
    if (!isMap(table)) continue;
    if (embed(table.name).trim() === "") errors.push(fault("design/architecture.yaml", "tableMissingName"));
  }

  if (!isMap(doc.network)) errors.push(fault("design/architecture.yaml", "archNetwork"));
  if (!isMap(doc.secrets)) errors.push(fault("design/architecture.yaml", "archSecrets"));
  if (!isMap(doc.cloud)) errors.push(fault("design/architecture.yaml", "archCloud"));
  if (prodstead) {
    const terraform = isMap(doc.terraform) ? doc.terraform : undefined;
    if (!terraform || !Array.isArray(terraform.modules)) errors.push(fault("design/architecture.yaml", "archTerraform"));
    const payment = isMap(doc.payment) ? doc.payment : undefined;
    if (!payment || embed(payment.binding).trim() === "") errors.push(fault("design/architecture.yaml", "archPayment"));
    const support = isMap(doc.support) ? doc.support : undefined;
    const widget = support ? embed(support.widget).trim() : "";
    if (widget !== "on" && widget !== "off") errors.push(fault("design/architecture.yaml", "archWidget"));
    const otlp = isMap(doc.otlp) ? doc.otlp : undefined;
    if (!otlp || embed(otlp.exporter).trim() === "") errors.push(fault("design/architecture.yaml", "archOtlp"));
  }

  const ui = doc.ui;
  if (isMap(ui)) {
    for (const key of ["components_dir", "tokens_file", "no_javascript"]) {
      if (embed(ui[key]).trim() === "") errors.push(fault("design/architecture.yaml", "archUiEmpty", { key }));
    }
    if (!Array.isArray(ui.packages)) errors.push(fault("design/architecture.yaml", "archUiPackages"));
    for (const pkg of asArray(ui.packages)) {
      if (!isMap(pkg)) continue;
      if (embed(pkg.name).trim() === "" || embed(pkg.why).trim() === "") {
        errors.push(fault("design/architecture.yaml", "uiPackageNoWhy", { name: embed(pkg.name) }));
      }
    }
    if (!Array.isArray(ui.browser_packages)) errors.push(fault("design/architecture.yaml", "archBrowserPackages"));
    if (!Array.isArray(ui.checks) || ui.checks.length === 0) errors.push(fault("design/architecture.yaml", "archUiChecks"));
  } else {
    errors.push(fault("design/architecture.yaml", "archUiMissing"));
  }

  const environments = isMap(doc.environments) ? doc.environments : undefined;
  if (!environments || !isMap(environments.uat)) errors.push(fault("design/architecture.yaml", "archUat"));
  if (!environments || !isMap(environments.production)) errors.push(fault("design/architecture.yaml", "archProduction"));

  const transactions = doc.transactions;
  if (!Array.isArray(transactions) || transactions.length === 0) errors.push(fault("design/architecture.yaml", "archNoTransactions"));
  for (const tx of asArray(transactions)) {
    if (!isMap(tx)) continue;
    if (embed(tx.name).trim() === "") errors.push(fault("design/architecture.yaml", "transactionMissingName"));
  }
  if (!Array.isArray(doc.out_of_scope) || doc.out_of_scope.length === 0) errors.push(fault("design/architecture.yaml", "archOutOfScope"));
  return errors;
}
