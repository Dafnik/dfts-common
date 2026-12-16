# dfts-common

[![combined downloads](https://img.shields.io/npm-stat/dw/dafnik?label=combined%20downloads&color=%237469B6&cacheSeconds=86400)](https://github.com/Dafnik/dfts-common)

The collection of collections.

## Development

Use Node.js 24 and the pnpm version pinned in `package.json`. Run `pnpm install --frozen-lockfile` at the workspace root.
Use the Vite+ CLI for tasks. If it is only installed locally, replace `vp` with `pnpm exec vp`. Each package ships ESM and TypeScript declarations from its own `dist/` directory.

| Command                              | Purpose                                                                    |
| ------------------------------------ | -------------------------------------------------------------------------- |
| `vp run build`                       | Build all packages with Vite+ caching                                      |
| `vp run test`                        | Run package tests and release helper tests                                 |
| `vp check`                           | Check formatting, lint rules and TypeScript                                |
| `vp fmt`                             | Format the workspace                                                       |
| `vp run --cache dfts-helper#build`   | Build one package                                                          |
| `vp run dfts-helper#test --coverage` | Generate HTML and Cobertura reports in the package's `coverage/` directory |

## Releases

Run `vp run changeset` for each publishable change. Select **one package per changeset** so it can ship independently.
For a change affecting two packages, run the command twice. Commit the generated Markdown files with the change.

| Command                                | Scope                                           |
| -------------------------------------- | ----------------------------------------------- |
| `vp run release:status`                | List pending versions and their changeset files |
| `vp run release --dry-run`             | Preview every pending release                   |
| `vp run release dfts-helper --dry-run` | Preview one package                             |
| `vp run release dfts-helper`           | Prepare only dfts-helper locally                |
| `vp run release`                       | Prepare all pending packages locally            |

Previews work offline and leave the workspace and Git refs unchanged. To prepare a release, start from a clean `main`
matching `origin/main`. Review the version table and confirm. Changesets updates the selected versions and changelogs,
consumes their changesets and creates a local commit. The helper tags that commit and prints the push command.
Declining the prompt leaves everything unchanged. If versioning fails before the commit, the helper restores the release files.

**Publishing is manual.** Inspect the release with `git show`, then run the printed command to push the commit and its
specific tags together. For example, a single package release might print:

```sh
git push --atomic origin main dfts-helper@2.2.0
```

Push the prepared release before starting another. Each tag triggers its own package workflow. The shared workflow checks
the tag and changelog, tests and builds the package, publishes the tarball to npm with provenance, then attaches a ZIP to the
GitHub release. Each npm package needs a trusted publisher configured for its calling workflow (`release-<package>.yml`).

## Subprojects

### dfts-helper

TypeScript Library with tons of utility tools helping in all projects.

[![npm version](https://npmx.dev/api/registry/badge/version/dfts-helper?color=7469B6&style=shieldsio)](https://npmx.dev/package/dfts-helper)
[![npm bundle size](https://npmx.dev/api/registry/badge/size/dfts-helper?color=7469B6&style=shieldsio)](https://npmx.dev/package/dfts-helper)
[![npm download per month](https://npmx.dev/api/registry/badge/downloads-month/dfts-helper?color=7469B6&style=shieldsio)](https://npmx.dev/package/dfts-helper)

### dfts-qrcode

`dfts-qrcode` is a tiny and simple-to-use Javascript QR-Code generator library. Fully type-safe and ES module compatible.

[![npm version](https://npmx.dev/api/registry/badge/version/dfts-qrcode?color=7469B6&style=shieldsio)](https://npmx.dev/package/dfts-qrcode)
[![npm bundle size](https://npmx.dev/api/registry/badge/size/dfts-qrcode?color=7469B6&style=shieldsio)](https://npmx.dev/package/dfts-qrcode)
[![npm download per month](https://npmx.dev/api/registry/badge/downloads-month/dfts-qrcode?color=7469B6&style=shieldsio)](https://npmx.dev/package/dfts-qrcode)

### ng-icons-manager

ng-icons-manager is a CLI utility for Angular projects that automatically scans your templates for used icons
from [`@ng-icons`](https://ng-icons.github.io/ng-icons) packages and copies only those into your project folder.  
This ensures **bundle-size friendliness**, **incremental updates**, and an easy developer experience.

[![npm version](https://npmx.dev/api/registry/badge/version/ng-icons-manager?color=7469B6&style=shieldsio)](https://npmx.dev/package/ng-icons-manager)
[![npm bundle size](https://npmx.dev/api/registry/badge/size/ng-icons-manager?color=7469B6&style=shieldsio)](https://npmx.dev/package/ng-icons-manager)
[![npm download per month](https://npmx.dev/api/registry/badge/downloads-month/ng-icons-manager?color=7469B6&style=shieldsio)](https://npmx.dev/package/ng-icons-manager)
