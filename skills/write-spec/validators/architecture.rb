#!/usr/bin/env ruby
# frozen_string_literal: true

# What: check spec/design/architecture.yaml.
# When: after the architecture prompt, and again from apply_change.rb.
# Again: yes. It only reads.
# A missing or empty architecture file fails. The architecture prompt can still create it.

require_relative "_load"

def validate_architecture(root)
  errors = []
  path = File.join(root, "design", "architecture.yaml")
  doc = load_yaml(path, errors)
  return errors unless doc.is_a?(Hash)

  errors << "architecture.yaml kind is #{doc["kind"].inspect}, expected architecture" unless doc["kind"] == "architecture"
  errors << "architecture.yaml stage is #{doc["stage"].inspect}" unless doc["stage"] == "software_architecture"
  errors << "architecture.yaml missing milestone" if doc["milestone"].to_s.strip.empty?
  errors << "architecture.yaml stores_done is not false" unless doc["stores_done"] == false
  %w[done implemented].each do |key|
    errors << "architecture.yaml has #{key}. Architecture does not store build state." if doc.key?(key)
  end
  errors << "architecture.yaml covers is empty" unless doc["covers"].is_a?(Array) && !doc["covers"].empty?

  components = doc["components"]
  errors << "architecture.yaml has no components" unless components.is_a?(Array) && !components.empty?
  Array(components).each do |component|
    next unless component.is_a?(Hash)
    errors << "a component is missing id" if component["id"].to_s.strip.empty?
  end

  tables = doc.dig("data", "tables")
  errors << "architecture.yaml has no tables" unless tables.is_a?(Array) && !tables.empty?
  Array(tables).each do |table|
    next unless table.is_a?(Hash)
    errors << "a table is missing name" if table["name"].to_s.strip.empty?
  end

  errors << "architecture.yaml network is missing" unless doc["network"].is_a?(Hash)
  errors << "architecture.yaml secrets is missing" unless doc["secrets"].is_a?(Hash)
  errors << "architecture.yaml cloud is missing" unless doc["cloud"].is_a?(Hash)
  errors << "architecture.yaml terraform.modules is missing" unless doc.dig("terraform", "modules").is_a?(Array)
  errors << "architecture.yaml payment.binding is empty" if doc.dig("payment", "binding").to_s.strip.empty?

  widget = doc.dig("support", "widget").to_s.strip
  errors << "architecture.yaml support.widget must be on or off" unless %w[on off].include?(widget)
  errors << "architecture.yaml otlp.exporter is empty" if doc.dig("otlp", "exporter").to_s.strip.empty?
  ui = doc["ui"]
  if ui.is_a?(Hash)
    %w[components_dir tokens_file no_javascript].each do |key|
      errors << "architecture.yaml ui.#{key} is empty" if ui[key].to_s.strip.empty?
    end
    packages = ui["packages"]
    errors << "architecture.yaml ui.packages is missing" unless packages.is_a?(Array)
    Array(packages).each do |package|
      next unless package.is_a?(Hash)
      errors << "ui package #{package["name"]} has no why" if package["name"].to_s.strip.empty? || package["why"].to_s.strip.empty?
    end
    errors << "architecture.yaml ui.browser_packages is missing" unless ui["browser_packages"].is_a?(Array)
    errors << "architecture.yaml ui.checks is empty" unless ui["checks"].is_a?(Array) && !ui["checks"].empty?
  else
    errors << "architecture.yaml ui is missing"
  end

  errors << "architecture.yaml environments.uat is missing" unless doc.dig("environments", "uat").is_a?(Hash)
  errors << "architecture.yaml environments.production is missing" unless doc.dig("environments", "production").is_a?(Hash)

  transactions = doc["transactions"]
  errors << "architecture.yaml has no transactions" unless transactions.is_a?(Array) && !transactions.empty?
  Array(transactions).each do |tx|
    next unless tx.is_a?(Hash)
    errors << "a transaction is missing name" if tx["name"].to_s.strip.empty?
  end

  errors << "architecture.yaml out_of_scope is empty" unless doc["out_of_scope"].is_a?(Array) && !doc["out_of_scope"].empty?
  errors
end

if $PROGRAM_NAME == __FILE__
  root = ARGV[0] || SPEC_ROOT
  finish_stage("architecture", validate_architecture(root))
end
