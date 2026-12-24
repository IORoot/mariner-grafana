## Agent skills

### Issue tracker

GitHub Issues in `IORoot/mariner-grafana`, via the `gh` CLI. See `docs/agents/issue-tracker.md`.

### Triage labels

Five defaults: `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: one `GLOSSARY.md` and `docs/adr/` at the repo root. See `docs/agents/domain.md`.

## Changelog

A change that a user would notice adds one line to the `Unreleased` section of `CHANGELOG.md` in the same pull request, under `New features`, `Bug fixes` or `Changes`. For internal work, put `Changelog: none` on a line of its own in a commit message; otherwise CI lists the commit messages. To release: `node ../mariner/scripts/changelog.mjs release 1.0.1 "<one short sentence>"` in the commit that bumps the version.
