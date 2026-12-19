#!/usr/bin/env ruby
# frozen_string_literal: true

# What: check one app's Prodstead spec with the house validators.
# When: after you write or change any spec file, and before you commit.
# Again: yes. It only reads. It works on a temp copy and never edits the app.
#
# Usage:
#   ruby check_spec.rb <app folder>                 # a folder holding spec/, app/, runtime.yaml
#   ruby check_spec.rb <app folder> --change <id>   # the live spec with changes/<id>/ laid over it
#   ruby check_spec.rb <spec root>                  # a tree with idea.yaml at its top (Prodstead's own tree)
#
# The validators come from ../validators (a copy, see validators/README.md), or from
# the folder in PRODSTEAD_VALIDATORS when that is set.
#
# A spec has two parts. Part one is research, idea and features, and it must exist and pass.
# Part two is milestones, epics and stories. It is checked when spec/milestones/ exists. A spec may stop after part one.
# Design files that are not written yet (design, architecture, ui) are skipped and named.

require "fileutils"
require "tmpdir"
require "yaml"

VALIDATORS = ENV["PRODSTEAD_VALIDATORS"] || File.expand_path("../validators", __dir__)
%w[research idea features milestones epics stories design architecture ui].each do |name|
  require File.join(VALIDATORS, name)
end

RUNTIME_FORMAT = "prodstead-app/1"
UNIT_KINDS = %w[service worker static job].freeze
DATA_KINDS = %w[postgres s3 d1 r2 kv].freeze
CLOUDFLARE_UNITS = %w[worker static job].freeze
CLOUDFLARE_DATA = %w[d1 r2 kv].freeze
AWS_UNITS = %w[service].freeze
# Where a service may run on each cloud. The owner of the app picks one in runs_on.
RUNS_ON = { "aws" => %w[fargate ec2] }.freeze
AWS_DATA = %w[postgres s3].freeze
LAYOUT_TOP = %w[spec app runtime.yaml business README.md CLAUDE.md AGENTS.md .gitignore].freeze
# The repo's own files. An app is its own repo, so they are allowed at the top of a repo (claim P182).
REPO_FILES = %w[LICENSE].freeze
WORKING = %w[.merged preview screenshots].freeze

def usage!
  warn "usage: ruby check_spec.rb <app folder | spec root> [--change <id>]"
  exit 2
end

args = ARGV.dup
change_id = nil
if (i = args.index("--change"))
  change_id = args[i + 1].to_s
  usage! if change_id.empty? || change_id.include?("/") || change_id.include?("..")
  args.slice!(i, 2)
end
usage! unless args.length == 1

target = File.expand_path(args[0])
usage! unless File.directory?(target)
if File.directory?(File.join(target, "spec"))
  app_dir = target
  spec_dir = File.join(target, "spec")
elsif File.basename(target) == "spec"
  app_dir = File.dirname(target)
  spec_dir = target
else
  app_dir = nil
  spec_dir = target
end

errors = []
warnings = []
notes = []

# Layout of the app folder: spec/, app/, runtime.yaml at its top.
if app_dir
  repo_top = File.exist?(File.join(app_dir, ".git"))
  extra = Dir.children(app_dir).reject { |name| LAYOUT_TOP.include?(name) || name.start_with?(".") || (repo_top && REPO_FILES.include?(name)) }
  warnings << "#{app_dir} has #{extra.sort.join(", ")} at its top. The layout allows only spec/, app/, runtime.yaml, business/, .work/, README.md, CLAUDE.md, AGENTS.md, .gitignore, and LICENSE at the top of a repo." unless extra.empty?
  warnings << "no app/ yet. Code goes in app/ when development starts." unless File.directory?(File.join(app_dir, "app"))
  runtime_path = File.join(app_dir, "runtime.yaml")
  if File.file?(runtime_path)
    begin
      rt = YAML.load_file(runtime_path)
      if rt.is_a?(Hash)
        errors << "runtime.yaml format is #{rt["format"].inspect}, expected #{RUNTIME_FORMAT}" unless rt["format"] == RUNTIME_FORMAT
        errors << "runtime.yaml app.id is missing" if rt.dig("app", "id").to_s.strip.empty?
        # cloud is a provider name, or a mapping with provider, account, region and dns.
        # clouds is a list of those, for an app on more than one cloud. Then each unit and data row names its cloud.
        provider = ->(raw) { (raw.is_a?(Hash) ? raw["provider"] : raw).to_s }
        errors << "runtime.yaml has cloud and clouds. Use one." if rt.key?("cloud") && rt.key?("clouds")
        clouds = rt.key?("clouds") ? Array(rt["clouds"]).map(&provider) : [provider.call(rt["cloud"])]
        clouds.reject!(&:empty?)
        errors << "runtime.yaml cloud is missing" if clouds.empty?
        cloud_of = lambda do |row, label|
          named = row["cloud"].to_s
          errors << "runtime.yaml #{label} names no cloud, and the file names #{clouds.join(" and ")}" if named.empty? && clouds.size > 1
          errors << "runtime.yaml #{label} is on #{named}, and the file does not name that cloud" unless named.empty? || clouds.include?(named)
          named.empty? ? clouds.first.to_s : named
        end
        units = rt["units"]
        errors << "runtime.yaml has no units" unless units.is_a?(Array) && !units.empty?
        Array(units).each do |unit|
          next unless unit.is_a?(Hash)
          kind = unit["kind"].to_s
          errors << "runtime.yaml unit #{unit["id"]} kind #{kind} is not one of #{UNIT_KINDS.join(", ")}" unless UNIT_KINDS.include?(kind)
          cloud = cloud_of.call(unit, "unit #{unit["id"]}")
          errors << "runtime.yaml unit #{unit["id"]} kind #{kind} cannot run on cloudflare" if cloud == "cloudflare" && !CLOUDFLARE_UNITS.include?(kind)
          errors << "runtime.yaml unit #{unit["id"]} kind #{kind} cannot run on aws" if cloud == "aws" && !AWS_UNITS.include?(kind)
          errors << "runtime.yaml unit #{unit["id"]} kind container is now service" if kind == "container"
          errors << "runtime.yaml unit #{unit["id"]} is a service and needs a dockerfile or a start_command" if kind == "service" && unit["dockerfile"].to_s.empty? && unit["start_command"].to_s.empty?
          runs_on = unit["runs_on"].to_s
          places = RUNS_ON[cloud]
          if !runs_on.empty? && kind != "service"
            errors << "runtime.yaml unit #{unit["id"]} names runs_on. Only a service names it"
          elsif kind == "service" && places
            errors << "runtime.yaml unit #{unit["id"]} is a service on #{cloud} and does not say where it runs. Ask the owner, then write runs_on: #{places.join(" or runs_on: ")}" if runs_on.empty?
            errors << "runtime.yaml unit #{unit["id"]} runs_on is #{runs_on}. A service on #{cloud} needs runs_on: #{places.join(" or runs_on: ")}" unless runs_on.empty? || places.include?(runs_on)
          end
          errors << "runtime.yaml unit #{unit["id"]} path #{unit["path"]} is not app/ or under it" unless unit["path"].to_s.start_with?("app/")
        end
        Array(rt["data"]).each do |store|
          next unless store.is_a?(Hash)
          kind = store["kind"].to_s
          errors << "runtime.yaml data #{store["id"]} kind #{kind} is not one of #{DATA_KINDS.join(", ")}" unless DATA_KINDS.include?(kind)
          cloud = cloud_of.call(store, "data #{store["id"]}")
          errors << "runtime.yaml data #{store["id"]} kind #{kind} cannot run on cloudflare" if cloud == "cloudflare" && !CLOUDFLARE_DATA.include?(kind)
          errors << "runtime.yaml data #{store["id"]} kind #{kind} cannot run on aws" if cloud == "aws" && !AWS_DATA.include?(kind)
        end
        Array(rt["secrets"]).each do |secret|
          errors << "runtime.yaml secrets must be names only, found #{secret.inspect}" unless secret.is_a?(String) && secret.match?(/\A[A-Z][A-Z0-9_]*\z/)
        end
      else
        errors << "runtime.yaml is not a map"
      end
    rescue StandardError => e
      errors << "runtime.yaml: #{e.message}"
    end
  else
    warnings << "no runtime.yaml yet. Write it before the first build."
  end
end

Dir.mktmpdir("prodstead-spec-") do |tmp|
  Dir.children(spec_dir).each do |name|
    next if %w[changes archive].include?(name)
    FileUtils.cp_r(File.join(spec_dir, name), tmp)
  end

  if change_id
    change_dir = File.join(spec_dir, "changes", change_id)
    if File.directory?(change_dir)
      Dir.glob(File.join(change_dir, "**", "*"), File::FNM_DOTMATCH).each do |path|
        next unless File.file?(path)
        rel = path.sub("#{change_dir}/", "")
        next if rel == "change.yaml" || File.basename(rel) == ".DS_Store"
        next if WORKING.include?(rel.split("/").first)
        dest = File.join(tmp, rel)
        FileUtils.mkdir_p(File.dirname(dest))
        FileUtils.cp(path, dest)
      end
      notes << "checked the live spec with changes/#{change_id}/ laid over it"
    else
      errors << "missing #{change_dir}"
    end
  end

  errors.concat(validate_research(tmp))
  errors.concat(validate_idea(tmp))
  feature_errors, ids = validate_features(tmp)
  errors.concat(feature_errors)
  # A spec has two parts. Part one is research, idea and features. Part two is delivery: milestones, epics and
  # stories. A spec may stop after part one. Part two is checked only when spec/milestones/ exists.
  milestones = epics = stories = 0
  if File.directory?(File.join(tmp, "milestones"))
    milestone_errors, _seen, milestones = validate_milestones(tmp, ids)
    errors.concat(milestone_errors)
    epic_errors, epics = validate_epics(tmp)
    errors.concat(epic_errors)
    story_errors, stories = validate_stories(tmp)
    errors.concat(story_errors)
  else
    notes << "stopped after features: spec/milestones/ is not written, so milestones, epics and stories were not checked"
  end
  cases = 0
  index = YAML.load_file(File.join(tmp, "features", "index.yaml")) rescue nil
  Array(index.is_a?(Hash) ? index["order"] : nil).each do |entry|
    doc = YAML.load_file(File.join(tmp, "features", entry["file"].to_s)) rescue nil
    Array(doc.is_a?(Hash) ? doc["items"] : nil).each { |item| cases += Array(item["cases"]).length if item.is_a?(Hash) }
  end
  notes << "#{ids.length} claims, #{cases} cases, #{milestones} milestones, #{epics} epics, #{stories} stories"

  { "design" => [:validate_design, "design.yaml"],
    "architecture" => [:validate_architecture, "architecture.yaml"],
    "ui" => [:validate_ui, "ui.yaml"] }.each do |stage, (fn, file)|
    if File.file?(File.join(tmp, "design", file))
      errors.concat(send(fn, tmp))
    else
      notes << "skipped #{stage}: spec/design/#{file} is not written yet"
    end
  end
  errors.map! { |line| line.gsub("#{tmp}/", "spec/").gsub(tmp, "spec") }
end

notes.each { |line| puts "note: #{line}" }
warnings.each { |line| puts "warn: #{line}" }
if errors.empty?
  puts "ok #{app_dir || spec_dir}"
  exit 0
end
errors.each { |line| warn "error: #{line}" }
warn "#{errors.length} errors"
exit 1
