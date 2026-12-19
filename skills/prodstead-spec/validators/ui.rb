#!/usr/bin/env ruby
# frozen_string_literal: true

# What: check spec/design/ui.yaml, and the look fields of every screen in spec/design/design.yaml.
# When: after the design prompt, and again from apply_change.rb.
# Again: yes. It only reads.
# A missing or empty ui.yaml fails. The design prompt can still create it.

require_relative "_load"

HEX_COLOR = /\A#[0-9a-fA-F]{6}\z/
MIN_TEXT_CONTRAST = 4.5

def channel(value)
  c = value / 255.0
  c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055)**2.4
end

def luminance(hex)
  r, g, b = hex.delete("#").scan(/../).map { |pair| pair.to_i(16) }
  0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b)
end

def contrast(a, b)
  hi, lo = [luminance(a), luminance(b)].sort.reverse
  (hi + 0.05) / (lo + 0.05)
end

def validate_ui(root)
  errors = []
  path = File.join(root, "design", "ui.yaml")
  ui = load_yaml(path, errors)
  return errors unless ui.is_a?(Hash)

  errors << "ui.yaml kind is #{ui["kind"].inspect}, expected ui" unless ui["kind"] == "ui"
  errors << "ui.yaml stores_done is not false" unless ui["stores_done"] == false
  %w[done implemented].each do |key|
    errors << "ui.yaml has #{key}. The ui file does not store build state." if ui.key?(key)
  end

  colors = ui.dig("tokens", "colors")
  if colors.is_a?(Hash) && !colors.empty?
    colors.each do |name, value|
      errors << "ui.yaml color #{name} is #{value.inspect}, expected #rrggbb" unless value.to_s.match?(HEX_COLOR)
    end
  else
    errors << "ui.yaml has no tokens.colors"
    colors = {}
  end
  # The dark theme overrides some tokens. Each dark token must name a light token.
  dark = ui.dig("tokens", "dark")
  if dark.nil?
    dark = {}
  elsif !dark.is_a?(Hash)
    errors << "ui.yaml tokens.dark is not a map"
    dark = {}
  end
  dark.each do |name, value|
    errors << "ui.yaml dark color #{name} is #{value.inspect}, expected #rrggbb" unless value.to_s.match?(HEX_COLOR)
    errors << "ui.yaml dark color #{name} has no light token of the same name" unless colors.key?(name)
  end
  themes = { "light" => colors }
  themes["dark"] = colors.merge(dark) unless dark.empty?

  fonts = ui.dig("tokens", "fonts")
  errors << "ui.yaml has no tokens.fonts" unless fonts.is_a?(Hash) && !fonts.empty?

  pairs = ui["text_pairs"]
  errors << "ui.yaml has no text_pairs" unless pairs.is_a?(Array) && !pairs.empty?
  Array(pairs).each do |pair|
    next unless pair.is_a?(Hash)
    unless colors[pair["text"]].to_s.match?(HEX_COLOR) && colors[pair["background"]].to_s.match?(HEX_COLOR)
      errors << "text pair #{pair["text"]} on #{pair["background"]} names a color that is not a token"
      next
    end
    themes.each do |theme, values|
      ratio = contrast(values[pair["text"]], values[pair["background"]])
      next if ratio >= MIN_TEXT_CONTRAST
      errors << format("text pair %s on %s is %.2f to 1 in the %s theme. The minimum is %.1f to 1.", pair["text"], pair["background"], ratio, theme, MIN_TEXT_CONTRAST)
    end
  end

  components = ui["components"]
  errors << "ui.yaml has no components" unless components.is_a?(Array) && !components.empty?
  ids = []
  Array(components).each do |component|
    next unless component.is_a?(Hash)
    %w[id story does].each do |key|
      errors << "ui component #{component["id"]} missing #{key}" if component[key].to_s.strip.empty?
    end
    ids << component["id"].to_s
  end
  errors << "ui.yaml has duplicate component ids" unless ids.length == ids.uniq.length
  errors << "ui.yaml has no rules" unless ui["rules"].is_a?(Array) && !ui["rules"].empty?
  Array(ui["rules"]).each_with_index do |rule, index|
    errors << "ui.yaml rule #{index + 1} is not text. Quote it if it has a colon and a space." unless rule.is_a?(String) && !rule.strip.empty?
  end

  design = load_yaml(File.join(root, "design", "design.yaml"), [])
  return errors unless design.is_a?(Hash)

  Array(design["screens"]).each do |screen|
    next unless screen.is_a?(Hash)
    sid = screen["id"]
    errors << "screen #{sid} missing layout" if screen["layout"].to_s.strip.empty?
    used = screen["components"]
    unless used.is_a?(Array) && !used.empty?
      errors << "screen #{sid} has no components"
      next
    end
    used.each do |name|
      errors << "screen #{sid} uses #{name}, which ui.yaml does not list" unless ids.include?(name.to_s)
    end
  end

  actions = Array(design.dig("contract", "actions")).map { |action| action.is_a?(Hash) ? action["name"].to_s : "" }
  dangerous = ui["dangerous_actions"]
  errors << "ui.yaml has no dangerous_actions" unless dangerous.is_a?(Array) && !dangerous.empty?
  Array(dangerous).each do |name|
    errors << "dangerous action #{name} is not a design contract action" unless actions.include?(name.to_s)
  end
  if ids.include?("confirm_action")
    Array(design["screens"]).each do |screen|
      next unless screen.is_a?(Hash)
      shown = Array(screen["actions"]).map(&:to_s) & Array(dangerous).map(&:to_s)
      next if shown.empty?
      unless Array(screen["components"]).map(&:to_s).include?("confirm_action")
        errors << "screen #{screen["id"]} shows #{shown.join(", ")} but does not use confirm_action"
      end
    end
  end
  errors
end

if $PROGRAM_NAME == __FILE__
  root = ARGV[0] || SPEC_ROOT
  finish_stage("ui", validate_ui(root))
end
