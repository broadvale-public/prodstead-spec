# Validators

These Ruby files are the spec validators. This folder is the only place they are kept. `scripts/check_spec.rb` loads
them.

- Prodstead runs these same files on its own spec. Its repo holds a copy of this repo at `app/vendor/prodstead-spec/`,
  and its spec scripts load the validators from that copy. Prodstead has no other copy of them.
- To change what a validator checks, change it here. Then pull this repo into Prodstead's copy.
- The running Prodstead app has no Ruby. It checks the case rules and the bet rules again in its own code, in
  `src/lib/server/spec_rules.ts`. A change to those rules here needs the same change there.
- The design, architecture and ui validators read `spec/design/*.yaml` directly.
- Validators that only Prodstead needs (guides, spec_copy, layout, spec_files) are not here. They are in Prodstead's
  repo.
- Each validator can run alone: `ruby validators/idea.rb <spec root>`. With no argument, the spec root is the current
  folder.
- To run the check with another copy, set `PRODSTEAD_VALIDATORS=<folder>`.
