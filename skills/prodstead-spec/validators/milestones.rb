#!/usr/bin/env ruby
# frozen_string_literal: true

# What: check milestone files and which claims they deliver.
# When: after the milestones prompt, and again from apply_change.rb.
# Again: yes. It only reads.
# Story bodies are checked by the stories validator.

require_relative "_load"
require_relative "features"

def validate_milestones(root, claim_ids = nil)
  errors = []
  if claim_ids.nil?
    feature_errors, claim_ids = validate_features(root)
    errors.concat(feature_errors)
  end
  known = Array(claim_ids)
  seen = Hash.new { |h, k| h[k] = [] }
  index = load_yaml(File.join(root, "milestones", "index.yaml"), errors)
  return [errors, seen, 0] unless index.is_a?(Hash)

  errors << "milestones/index.yaml stores_done is not false" unless index["stores_done"] == false
  order = index["order"]
  errors << "milestones/index.yaml has no order" unless order.is_a?(Array) && !order.empty?
  count = 0
  Array(order).each do |entry|
    count += 1
    path = File.join(root, "milestones", entry["file"].to_s)
    milestone = load_yaml(path, errors)
    next unless milestone.is_a?(Hash)
    mid = milestone["id"].to_s
    errors << "#{entry["file"]} id is #{mid}, index says #{entry["id"]}" unless mid == entry["id"].to_s
    errors << "#{mid} stores_done is not false" unless milestone["stores_done"] == false
    errors << "#{mid} has no delivers" unless milestone["delivers"].is_a?(Array) && !milestone["delivers"].empty?
    errors << "#{mid} has no epics" unless milestone["epics"].is_a?(Array) && !milestone["epics"].empty?
    %w[done implemented status].each do |key|
      errors << "#{mid} has #{key}. Milestones do not store build state." if milestone.key?(key)
    end
    Array(milestone["delivers"]).each do |row|
      claim = row["id"].to_s
      errors << "#{mid} delivers unknown #{claim}" unless known.include?(claim)
      if row.key?("part")
        errors << "#{mid} #{claim} has an empty part" if row["part"].to_s.strip.empty?
        seen[claim] << :part
      else
        seen[claim] << :whole
      end
    end
  end
  known.each do |claim|
    kinds = seen[claim] || []
    if kinds.empty?
      errors << "#{claim} is in no milestone"
    elsif kinds.include?(:whole) && kinds.length > 1
      errors << "#{claim} is delivered whole and also listed again"
    elsif !kinds.include?(:whole) && kinds.length < 2
      errors << "#{claim} has a single part. Deliver it whole, or split it across milestones."
    end
  end
  [errors, seen, count]
end

if $PROGRAM_NAME == __FILE__
  root = ARGV[0] || SPEC_ROOT
  errors, _seen, count = validate_milestones(root)
  if errors.empty?
    puts "ok milestones #{count}"
    exit 0
  end
  warn errors.join("\n")
  exit 1
end
