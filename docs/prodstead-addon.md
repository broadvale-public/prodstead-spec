# Prodstead add-on

prodstead-spec is the spec format of Prodstead, a platform that builds, checks and releases apps. You do not need
Prodstead to use prodstead-spec. Prodstead's own rules are an add-on. `check` applies them only when you ask:

```sh
npx prodstead-spec check . --addon prodstead
```

The add-on adds three things: folder rules, `runtime.yaml`, and four rules for `spec/design/architecture.yaml`. Skip this page if Prodstead does not build your app.

## Folder rules

These give warnings, not errors. They never fail the check.

- The top of the app folder may hold only `spec/`, `app/`, `runtime.yaml`, `business/`, `README.md`, `CLAUDE.md`,
  `AGENTS.md` and `.gitignore`. Names that start with `.` are allowed. `LICENSE` is allowed when the app folder is the
  top of a git repo.
- The code goes in `app/`. A missing `app/` gives a warning.

```
warn: /path/to/addon-demo has src, test, test-results at its top. The layout allows only spec/, app/, runtime.yaml, business/, .work/, README.md, CLAUDE.md, AGENTS.md, .gitignore, and LICENSE at the top of a repo.
warn: no app/ yet. Code goes in app/ when development starts.
warn: no runtime.yaml yet. Write it before the first build.
```

## runtime.yaml

`runtime.yaml` sits at the top of the app folder, beside `spec/`. It says how the app builds and runs. A missing file is
a warning. When the file exists, these rules are errors:

| Field | Rule |
| --- | --- |
| `format` | `prodstead-app/1` |
| `app.id` | Not empty |
| `cloud` or `clouds` | One of them, not both. `cloud` is a provider name or a map with `provider`. `clouds` is a list of those. |
| `units` | At least one. Each `kind` is `service`, `worker`, `static` or `job`. Each `path` is `app/` or under it. |
| `units[]` on `cloudflare` | `kind` is `worker`, `static` or `job` |
| `units[]` on `aws` | `kind` is `service` |
| `units[]` with `kind: service` | Has `dockerfile` or `start_command`. On `aws` it also has `runs_on: fargate` or `runs_on: ec2`. Only a service has `runs_on`. |
| `data[]` | Each `kind` is `postgres`, `s3`, `d1`, `r2` or `kv`. On `cloudflare`: `d1`, `r2` or `kv`. On `aws`: `postgres` or `s3`. |
| `cloud` on a unit or data row | With `clouds`, every row names its cloud, and it must be in the list |
| `secrets` | Names only, in upper case, such as `API_KEY`. Never a value. |

The kind `container` is refused, with the message that it is now `service`.

An example that breaks several rules, and the real output:

```yaml
format: prodstead-app/1
app: { id: my-app, name: My App, owner: Ada }
cloud: aws
units:
  - { id: api, kind: service, path: app/api, dockerfile: app/api/Dockerfile }
  - { id: web, kind: worker, path: web }
data:
  - { id: DB, kind: d1 }
secrets: [API_KEY, "sk-live-123"]
```

```
error: runtime.yaml unit api is a service on aws and does not say where it runs. Ask the owner, then write runs_on: fargate or runs_on: ec2
error: runtime.yaml unit web kind worker cannot run on aws
error: runtime.yaml unit web path web is not app/ or under it
error: runtime.yaml data DB kind d1 cannot run on aws
error: runtime.yaml secrets must be names only, found "sk-live-123"
5 errors
```

A spec in format version 1 (no `format` key in `idea.yaml`) always gets the `runtime.yaml` check, without the flag. The
folder rules still need `--addon prodstead`.

## architecture.yaml

When `spec/design/architecture.yaml` exists, the add-on also requires these keys. Without the add-on they are not
checked. The other rules for this file are in [Spec format](spec-format.md#designarchitectureyaml).

| Field | Rule |
| --- | --- |
| `terraform.modules` | A list |
| `payment.binding` | Not empty |
| `support.widget` | `on` or `off` |
| `otlp.exporter` | Not empty |

An `architecture.yaml` that meets every core rule and has none of these four keys:

```
$ npx prodstead-spec check .
ok /path/to/arch-demo
$ npx prodstead-spec check . --addon prodstead
error: architecture.yaml terraform.modules is missing
error: architecture.yaml payment.binding is empty
error: architecture.yaml support.widget must be on or off
error: architecture.yaml otlp.exporter is empty
4 errors
```

## import-app

The [`import-app`](../skills/import-app/SKILL.md) skill moves an existing app's code into this layout on a new branch,
and writes `runtime.yaml` and a short first spec. Use it only for an app that Prodstead will build. To write a spec for
an existing app without moving its code, use `spec-from-app`. See [Migrating](migrating.md).
