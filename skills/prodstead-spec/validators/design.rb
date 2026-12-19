#!/usr/bin/env ruby
# frozen_string_literal: true

# What: check spec/design/design.yaml.
# When: after the design prompt, and again from apply_change.rb.
# Again: yes. It only reads.
# A missing or empty design file fails. The design prompt can still create it.

require_relative "_load"

def validate_design(root)
  errors = []
  path = File.join(root, "design", "design.yaml")
  design = load_yaml(path, errors)
  return errors unless design.is_a?(Hash)

  errors << "design.yaml kind is #{design["kind"].inspect}, expected design" unless design["kind"] == "design"
  errors << "design.yaml stage is #{design["stage"].inspect}" unless design["stage"] == "software_design"
  errors << "design.yaml missing milestone" if design["milestone"].to_s.strip.empty?
  errors << "design.yaml stores_done is not false" unless design["stores_done"] == false
  %w[done implemented].each do |key|
    errors << "design.yaml has #{key}. Design does not store build state." if design.key?(key)
  end
  errors << "design.yaml covers is empty" unless design["covers"].is_a?(Array) && !design["covers"].empty?
  screens = design["screens"]
  errors << "design.yaml has no screens" unless screens.is_a?(Array) && !screens.empty?
  Array(screens).each do |screen|
    next unless screen.is_a?(Hash)
    errors << "a screen is missing id" if screen["id"].to_s.strip.empty?
    errors << "#{screen["id"]} missing title" if screen["title"].to_s.strip.empty?
  end
  errors << "design.yaml has no states" unless design["states"].is_a?(Array) && !design["states"].empty?
  Array(design["errors"]).each do |err|
    next unless err.is_a?(Hash)
    %w[id when text].each do |key|
      errors << "error #{err["id"]} missing #{key}" if err[key].to_s.strip.empty?
    end
  end
  errors << "design.yaml has no errors" unless design["errors"].is_a?(Array) && !design["errors"].empty?
  actions = design.dig("contract", "actions")
  errors << "design.yaml has no contract actions" unless actions.is_a?(Array) && !actions.empty?
  Array(actions).each do |action|
    next unless action.is_a?(Hash)
    errors << "a contract action is missing name" if action["name"].to_s.strip.empty?
  end
  errors << "design.yaml out_of_scope is empty" unless design["out_of_scope"].is_a?(Array) && !design["out_of_scope"].empty?
  errors
end

if $PROGRAM_NAME == __FILE__
  root = ARGV[0] || SPEC_ROOT
  finish_stage("design", validate_design(root))
end
