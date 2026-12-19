#!/usr/bin/env ruby
# frozen_string_literal: true

# What: check the feature checklist and return the claim ids.
# When: after the features prompt, and again from apply_change.rb.
# Again: yes. It only reads.
# An empty features directory fails. The features prompt can still create it.
# A claim is a proposition, a reason, and cases. The old refuted_if field is refused.

require_relative "_load"

CASE_FIELDS = %w[id given do refuted_when checked_by].freeze

# The lists a case is checked against live in features/names.yaml, under names.cases.
def case_rules(root, errors)
  path = File.join(root, "features", "names.yaml")
  return [[], []] unless File.file?(path)
  names = load_yaml(path, errors)
  rules = names.is_a?(Hash) ? names.dig("names", "cases") : nil
  unless rules.is_a?(Hash)
    errors << "features/names.yaml has no names.cases"
    return [[], []]
  end
  checkers = Array(rules["checked_by"]).map(&:to_s)
  vague = Array(rules["vague_words"]).map { |word| word.to_s.downcase }
  errors << "features/names.yaml names.cases.checked_by is empty" if checkers.empty?
  errors << "features/names.yaml names.cases.vague_words is empty" if vague.empty?
  [checkers, vague]
end

def validate_cases(file, item, checkers, vague, errors)
  claim = item["id"].to_s
  cases = item["cases"]
  unless cases.is_a?(Array) && !cases.empty?
    errors << "#{file} #{claim} has no cases"
    return
  end
  cases.each_with_index do |row, index|
    expected = "#{claim}.#{index + 1}"
    unless row.is_a?(Hash)
      errors << "#{file} #{expected} is not a case"
      next
    end
    errors << "#{file} case id is #{row["id"]}, expected #{expected}" unless row["id"].to_s == expected
    CASE_FIELDS.each do |key|
      errors << "#{file} #{expected} missing #{key}" if row[key].to_s.strip.empty?
    end
    extra = row.keys - CASE_FIELDS - ["threshold"]
    errors << "#{file} #{expected} has unknown fields #{extra.join(", ")}" unless extra.empty?
    by = row["checked_by"].to_s
    errors << "#{file} #{expected} checked_by is #{by}, not one of #{checkers.join(", ")}" unless by.empty? || checkers.include?(by)
    words = row["refuted_when"].to_s.downcase.scan(/[a-z]+(?:-[a-z]+)*/)
    used = words & vague
    errors << "#{file} #{expected} refuted_when uses #{used.join(", ")}. Say what is observed, with a number where one applies." unless used.empty?
    if row.key?("threshold") && !row["threshold"].to_s.match?(/\d/)
      errors << "#{file} #{expected} threshold holds no number"
    end
  end
end

def validate_features(root)
  errors = []
  ids = []
  checkers, vague = case_rules(root, errors)
  index = load_yaml(File.join(root, "features", "index.yaml"), errors)
  if index.is_a?(Hash)
    errors << "features/index.yaml stores_done is not false" unless index.dig("checklist", "stores_done") == false
    order = index["order"]
    errors << "features/index.yaml has no order" unless order.is_a?(Array) && !order.empty?
    Array(order).each do |entry|
      path = File.join(root, "features", entry["file"].to_s)
      doc = load_yaml(path, errors)
      next unless doc.is_a?(Hash)
      errors << "#{entry["file"]} render is not checklist" unless doc["render"] == "checklist"
      errors << "#{entry["file"]} stores_done is not false" unless doc["stores_done"] == false
      items = Array(doc["items"])
      errors << "#{entry["file"]} item count is #{items.length}, index says #{entry["items"]}" unless entry["items"].to_i == items.length
      items.each do |item|
        ids << item["id"].to_s
        %w[id action title proposition reason].each do |key|
          errors << "#{entry["file"]} #{item["id"]} missing #{key}" if item[key].to_s.strip.empty?
        end
        errors << "#{entry["file"]} #{item["id"]} has refuted_if. A claim lists cases." if item.key?("refuted_if")
        validate_cases(entry["file"], item, checkers, vague, errors)
        %w[done implemented status].each do |key|
          errors << "#{entry["file"]} #{item["id"]} has #{key}. The checklist does not store build state." if item.key?(key)
        end
      end
    end
    %w[names.yaml plan.yaml].each do |file|
      errors << "missing features/#{file}" unless File.file?(File.join(root, "features", file))
    end
  end

  errors << "duplicate claim ids" unless ids.length == ids.uniq.length
  numbers = ids.map { |id| id[/^P(\d+)$/, 1] }
  if ids.empty?
    errors << "features have no claims"
  elsif numbers.any?(&:nil?)
    errors << "a claim id is not P followed by a number"
  else
    ordered = numbers.map(&:to_i).sort
    errors << "claim ids must be P1 through P#{ordered.max} with no gaps" unless ordered == (1..ordered.max).to_a
  end
  [errors, ids]
end

if $PROGRAM_NAME == __FILE__
  root = ARGV[0] || SPEC_ROOT
  errors, ids = validate_features(root)
  if errors.empty?
    puts "ok features #{ids.length} claims"
    exit 0
  end
  warn errors.join("\n")
  exit 1
end
