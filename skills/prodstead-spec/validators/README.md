# Validators

These Ruby files are the spec validators that Prodstead itself runs. `scripts/check_spec.rb` loads them.

- Do not change what a validator checks here without making the same change in Prodstead. Prodstead checks every spec
  with its own copy when an app is saved or released.
- The design, architecture and ui validators read `spec/design/*.yaml` directly.
- Validators that only Prodstead needs (guides, spec_copy, layout, spec_files) are not here.
- To run the check with another copy, set `PRODSTEAD_VALIDATORS=<folder>`.
