import path from "node:path";
import { loadYaml } from "../load.js";
import { checkMessages } from "../messages.js";
import { asArray, embed, fill, hasKey, isMap, rubyInspect } from "../util.js";

export function validateArchitecture(root: string): string[] {
  const errors: string[] = [];
  const doc = loadYaml(path.join(root, "design", "architecture.yaml"), errors);
  if (!isMap(doc)) return errors;

  if (doc.kind !== "architecture") errors.push(fill(checkMessages.archKind, { kind: rubyInspect(doc.kind) }));
  if (doc.stage !== "software_architecture") errors.push(fill(checkMessages.archStage, { stage: rubyInspect(doc.stage) }));
  if (embed(doc.milestone).trim() === "") errors.push(checkMessages.archMissingMilestone);
  if (doc.stores_done !== false) errors.push(checkMessages.archStoresDone);
  for (const key of ["done", "implemented"]) {
    if (hasKey(doc, key)) errors.push(fill(checkMessages.archBuildState, { key }));
  }
  if (!Array.isArray(doc.covers) || doc.covers.length === 0) errors.push(checkMessages.archCoversEmpty);

  const components = doc.components;
  if (!Array.isArray(components) || components.length === 0) errors.push(checkMessages.archNoComponents);
  for (const component of asArray(components)) {
    if (!isMap(component)) continue;
    if (embed(component.id).trim() === "") errors.push(checkMessages.componentMissingId);
  }

  const data = isMap(doc.data) ? doc.data : undefined;
  const tables = data ? data.tables : undefined;
  if (!Array.isArray(tables) || tables.length === 0) errors.push(checkMessages.archNoTables);
  for (const table of asArray(tables)) {
    if (!isMap(table)) continue;
    if (embed(table.name).trim() === "") errors.push(checkMessages.tableMissingName);
  }

  if (!isMap(doc.network)) errors.push(checkMessages.archNetwork);
  if (!isMap(doc.secrets)) errors.push(checkMessages.archSecrets);
  if (!isMap(doc.cloud)) errors.push(checkMessages.archCloud);
  const terraform = isMap(doc.terraform) ? doc.terraform : undefined;
  if (!terraform || !Array.isArray(terraform.modules)) errors.push(checkMessages.archTerraform);
  const payment = isMap(doc.payment) ? doc.payment : undefined;
  if (!payment || embed(payment.binding).trim() === "") errors.push(checkMessages.archPayment);

  const support = isMap(doc.support) ? doc.support : undefined;
  const widget = support ? embed(support.widget).trim() : "";
  if (widget !== "on" && widget !== "off") errors.push(checkMessages.archWidget);
  const otlp = isMap(doc.otlp) ? doc.otlp : undefined;
  if (!otlp || embed(otlp.exporter).trim() === "") errors.push(checkMessages.archOtlp);

  const ui = doc.ui;
  if (isMap(ui)) {
    for (const key of ["components_dir", "tokens_file", "no_javascript"]) {
      if (embed(ui[key]).trim() === "") errors.push(fill(checkMessages.archUiEmpty, { key }));
    }
    if (!Array.isArray(ui.packages)) errors.push(checkMessages.archUiPackages);
    for (const pkg of asArray(ui.packages)) {
      if (!isMap(pkg)) continue;
      if (embed(pkg.name).trim() === "" || embed(pkg.why).trim() === "") {
        errors.push(fill(checkMessages.uiPackageNoWhy, { name: embed(pkg.name) }));
      }
    }
    if (!Array.isArray(ui.browser_packages)) errors.push(checkMessages.archBrowserPackages);
    if (!Array.isArray(ui.checks) || ui.checks.length === 0) errors.push(checkMessages.archUiChecks);
  } else {
    errors.push(checkMessages.archUiMissing);
  }

  const environments = isMap(doc.environments) ? doc.environments : undefined;
  if (!environments || !isMap(environments.uat)) errors.push(checkMessages.archUat);
  if (!environments || !isMap(environments.production)) errors.push(checkMessages.archProduction);

  const transactions = doc.transactions;
  if (!Array.isArray(transactions) || transactions.length === 0) errors.push(checkMessages.archNoTransactions);
  for (const tx of asArray(transactions)) {
    if (!isMap(tx)) continue;
    if (embed(tx.name).trim() === "") errors.push(checkMessages.transactionMissingName);
  }
  if (!Array.isArray(doc.out_of_scope) || doc.out_of_scope.length === 0) errors.push(checkMessages.archOutOfScope);
  return errors;
}
