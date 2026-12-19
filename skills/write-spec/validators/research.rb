#!/usr/bin/env ruby
# frozen_string_literal: true

# What: check the research note for one change.
# When: before the idea stage, and again from apply_change.rb.
# Again: yes. It only reads.
# An empty or missing note fails. The research prompt can still create it.

require_relative "_load"

RESEARCH_HEADINGS = [
  "## Question",
  "## Sources",
  "## What a person must do there",
  "## Already true there",
  "## Do not copy",
  "## Differences that can become claims",
].freeze

def validate_research(root)
  errors = []
  path = File.join(root, "research", "note.md")
  unless File.file?(path)
    errors << "missing #{path}"
    return errors
  end
  text = File.read(path)
  if text.strip.empty?
    errors << "#{path} is empty"
    return errors
  end
  RESEARCH_HEADINGS.each do |heading|
    errors << "#{path} missing heading #{heading}" unless text.include?(heading)
  end
  source = text.split("## What a person must do there", 2).first.to_s
  errors << "#{path} sources have no URL and no file path" unless source.match?(/https?:\/\/|\.yaml|\.md/)
  errors << "#{path} assigns a claim id. Research does not." if text.match?(/^P\d+\b/) || text.include?("id: P")
  theme = File.join(root, "research", "theme.md")
  if File.file?(theme)
    body = File.read(theme)
    ["## Colors", "## Type", "## Shapes"].each do |heading|
      errors << "#{theme} missing heading #{heading}" unless body.include?(heading)
    end
    errors << "#{theme} names no source file or URL" unless body.match?(/https?:\/\/|research\/[\w.-]+\.(pdf|png|jpg|md)/)
  end
  errors
end

if $PROGRAM_NAME == __FILE__
  root = ARGV[0] || SPEC_ROOT
  finish_stage("research", validate_research(root))
end
