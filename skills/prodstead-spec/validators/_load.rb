# What: shared YAML load for the stage validators.
# When: required by a stage validator. Not a stage itself.
# Again: yes. It only reads.

require "yaml"

# The app folder holds spec/ and app/. These scripts live in app/scripts.
APP_ROOT = File.expand_path("../..", __dir__)
SPEC_ROOT = File.expand_path("../../../spec", __dir__)

def load_yaml(path, errors)
  unless File.file?(path)
    errors << "missing #{path}"
    return nil
  end
  doc = YAML.load_file(path)
  if doc.nil? || doc == false
    errors << "#{path} is empty"
    return nil
  end
  doc
rescue StandardError => e
  errors << "#{path}: #{e.message}"
  nil
end

def finish_stage(name, errors)
  if errors.empty?
    puts "ok #{name}"
    exit 0
  end
  warn errors.join("\n")
  exit 1
end
