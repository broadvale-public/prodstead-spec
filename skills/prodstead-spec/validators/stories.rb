#!/usr/bin/env ruby
# frozen_string_literal: true

# What: check each story file has build steps and a how.
# When: after the stories prompt, and again from apply_change.rb.
# Again: yes. It only reads.
# A missing story file fails. The stories prompt can still create it.

require_relative "_load"

def validate_stories(root)
  errors = []
  count = 0
  story_ids = []
  index = load_yaml(File.join(root, "milestones", "index.yaml"), errors)
  return [errors, count] unless index.is_a?(Hash)

  Array(index["order"]).each do |entry|
    path = File.join(root, "milestones", entry["file"].to_s)
    milestone = load_yaml(path, errors)
    next unless milestone.is_a?(Hash)
    mid = milestone["id"].to_s
    delivered = {}
    Array(milestone["delivers"]).each { |row| delivered[row["id"].to_s] = row }
    covered = Hash.new { |h, k| h[k] = [] }
    Array(milestone["epics"]).each do |epic_entry|
      epic_path = File.join(root, "milestones", mid, epic_entry["file"].to_s)
      epic = load_yaml(epic_path, errors)
      next unless epic.is_a?(Hash)
      Array(epic["stories"]).each do |pointer|
        next unless pointer.is_a?(Hash) && !pointer["file"].to_s.empty?
        count += 1
        sid = pointer["id"].to_s
        story_ids << sid
        story_path = File.expand_path(pointer["file"].to_s, File.dirname(epic_path))
        story = load_yaml(story_path, errors)
        next unless story.is_a?(Hash)
        errors << "#{story_path} id is #{story["id"]}, epic says #{sid}" unless story["id"].to_s == sid
        errors << "#{sid} epic is #{story["epic"]}" unless story["epic"].to_s == epic["id"].to_s
        errors << "#{sid} milestone is #{story["milestone"]}" unless story["milestone"].to_s == mid
        %w[title claim refuted_if].each do |key|
          errors << "#{sid} missing #{key}" if story[key].to_s.strip.empty?
        end
        %w[build how].each do |key|
          rows = story[key]
          empty = !rows.is_a?(Array) || rows.empty? || rows.any? { |row| row.to_s.strip.empty? }
          errors << "#{sid} #{key} needs at least one step" if empty
        end
        %w[done implemented status].each do |key|
          errors << "#{sid} has #{key}. Stories do not store build state." if story.key?(key)
        end
        claim = story["claim"].to_s
        unless delivered.key?(claim)
          errors << "#{sid} claim #{claim} is not delivered by #{mid}"
          next
        end
        covered[claim] << story
        if delivered[claim].key?("part") && story["part"].to_s.strip.empty?
          errors << "#{sid} covers a partial claim #{claim} but has no part"
        end
      end
    end
    delivered.each_key do |claim|
      errors << "#{mid} #{claim} has no story" if covered[claim].empty?
    end
  end
  errors << "duplicate story ids" unless story_ids.length == story_ids.uniq.length
  [errors, count]
end

if $PROGRAM_NAME == __FILE__
  root = ARGV[0] || SPEC_ROOT
  errors, count = validate_stories(root)
  if errors.empty?
    puts "ok stories #{count}"
    exit 0
  end
  warn errors.join("\n")
  exit 1
end
