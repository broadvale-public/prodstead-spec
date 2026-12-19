#!/usr/bin/env ruby
# frozen_string_literal: true

# What: check idea.yaml.
# When: after the idea prompt, and again from apply_change.rb.
# Again: yes. It only reads.
# A missing or empty idea.yaml fails. The idea prompt can still create it.
# Bets are checked here: every field, a number in kill_if, a date, and known feature groups.

require_relative "_load"

def validate_idea(root)
  errors = []
  path = File.join(root, "idea.yaml")
  idea = load_yaml(path, errors)
  return errors unless idea.is_a?(Hash)

  errors << "idea.yaml kind is #{idea["kind"].inspect}, expected idea" unless idea["kind"] == "idea"
  %w[problem who outcome how_a_claim_is_written constraints non_goals unknowns next].each do |key|
    errors << "idea.yaml missing #{key}" if idea[key].nil? || idea[key].to_s.strip.empty?
  end
  %w[done implemented].each do |key|
    errors << "idea.yaml has #{key}. The idea does not store build state." if idea.key?(key)
  end
  people = idea["who"]
  if people.is_a?(Array) && !people.empty?
    people.each do |person|
      next unless person.is_a?(Hash)
      %w[id who needs].each do |key|
        errors << "idea.yaml who #{person["id"]} missing #{key}" if person[key].to_s.strip.empty?
      end
    end
  else
    errors << "idea.yaml who has no people"
  end
  unknowns = idea["unknowns"]
  if unknowns.is_a?(Array)
    unknowns.each do |row|
      next unless row.is_a?(Hash)
      errors << "idea.yaml unknown missing id" if row["id"].to_s.strip.empty?
      errors << "idea.yaml unknown #{row["id"]} missing question" if row["question"].to_s.strip.empty?
    end
  end
  %w[proposition reason refuted_if cases].each do |key|
    errors << "idea.yaml has #{key}. A claim belongs in features." if idea.key?(key)
  end
  errors.concat(validate_bets(root, idea))
  errors
end

BET_FIELDS = %w[id bet features metric source kill_if review_by].freeze

def validate_bets(root, idea)
  errors = []
  bets = idea["bets"]
  unless bets.is_a?(Array) && !bets.empty?
    errors << "idea.yaml has no bets"
    return errors
  end
  groups = []
  sources = []
  index_path = File.join(root, "features", "index.yaml")
  if File.file?(index_path)
    index = load_yaml(index_path, errors)
    groups = Array(index["order"]).map { |entry| entry["id"].to_s } if index.is_a?(Hash)
  end
  names_path = File.join(root, "features", "names.yaml")
  if File.file?(names_path)
    names = load_yaml(names_path, errors)
    sources = Array(names.dig("names", "bets", "sources")).map(&:to_s) if names.is_a?(Hash)
  end
  bets.each_with_index do |bet, index|
    expected = "B#{index + 1}"
    unless bet.is_a?(Hash)
      errors << "idea.yaml bet #{expected} is not a bet"
      next
    end
    errors << "idea.yaml bet id is #{bet["id"]}, expected #{expected}" unless bet["id"].to_s == expected
    BET_FIELDS.each do |key|
      value = bet[key]
      empty = value.is_a?(Array) ? value.empty? : value.to_s.strip.empty?
      errors << "idea.yaml bet #{expected} missing #{key}" if empty
    end
    errors << "idea.yaml bet #{expected} kill_if holds no number" unless bet["kill_if"].to_s.match?(/\d/)
    errors << "idea.yaml bet #{expected} review_by is not a date like 2027-03-31" unless bet["review_by"].to_s.match?(/\A\d{4}-\d{2}-\d{2}\z/)
    unless sources.empty? || sources.include?(bet["source"].to_s)
      errors << "idea.yaml bet #{expected} source is #{bet["source"]}, not one of #{sources.join(", ")}"
    end
    Array(bet["features"]).each do |group|
      errors << "idea.yaml bet #{expected} covers unknown feature group #{group}" unless groups.empty? || groups.include?(group.to_s)
    end
  end
  errors
end

if $PROGRAM_NAME == __FILE__
  root = ARGV[0] || SPEC_ROOT
  finish_stage("idea", validate_idea(root))
end
