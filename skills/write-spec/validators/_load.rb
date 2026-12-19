# What: shared YAML load for the stage validators.
# When: required by a stage validator. Not a stage itself.
# Again: yes. It only reads.

require "yaml"

# The spec root a validator uses when it is run alone with no argument. A caller that knows where the spec is,
# such as Prodstead's own scripts, sets SPEC_ROOT before it loads a validator.
SPEC_ROOT = Dir.pwd unless defined?(SPEC_ROOT)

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
