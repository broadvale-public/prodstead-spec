#!/usr/bin/env ruby
# frozen_string_literal: true

# What: check that each epic is an index with a goal and story file pointers.
# When: after the epics prompt, and again from apply_change.rb.
# Again: yes. It only reads.
# An inline story fails here. The story body is checked by the stories validator.

require_relative "_load"

def validate_epics(root)
  errors = []
  count = 0
  index = load_yaml(File.join(root, "milestones", "index.yaml"), errors)
  return [errors, count] unless index.is_a?(Hash)

  Array(index["order"]).each do |entry|
    path = File.join(root, "milestones", entry["file"].to_s)
    milestone = load_yaml(path, errors)
    next unless milestone.is_a?(Hash)
    mid = milestone["id"].to_s
    Array(milestone["epics"]).each do |epic_entry|
      count += 1
      epic_path = File.join(root, "milestones", mid, epic_entry["file"].to_s)
      epic = load_yaml(epic_path, errors)
      next unless epic.is_a?(Hash)
      eid = epic["id"].to_s
      errors << "#{epic_path} id is #{eid}, milestone says #{epic_entry["id"]}" unless eid == epic_entry["id"].to_s
      errors << "#{eid} milestone is #{epic["milestone"]}" unless epic["milestone"].to_s == mid
      errors << "#{eid} missing goal" if epic["goal"].to_s.strip.empty?
      errors << "#{eid} stores_done is not false" unless epic["stores_done"] == false
      %w[build how proves refuted_if].each do |key|
        errors << "#{eid} has #{key}. An epic does not carry the build." if epic.key?(key)
      end
      stories = epic["stories"]
      errors << "#{eid} has no stories" unless stories.is_a?(Array) && !stories.empty?
      Array(stories).each do |story|
        if !story.is_a?(Hash) || story["file"].to_s.empty?
          errors << "#{eid} has an inline story. Stories are files."
          next
        end
        errors << "#{eid} story missing id" if story["id"].to_s.empty?
        story_path = File.expand_path(story["file"].to_s, File.dirname(epic_path))
        errors << "#{story["id"]} file is missing" unless File.file?(story_path)
      end
    end
  end
  [errors, count]
end

if $PROGRAM_NAME == __FILE__
  root = ARGV[0] || SPEC_ROOT
  errors, count = validate_epics(root)
  if errors.empty?
    puts "ok epics #{count}"
    exit 0
  end
  warn errors.join("\n")
  exit 1
end
