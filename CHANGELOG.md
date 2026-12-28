# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [0.1.0] - 2026-12-28

### Added

- Parser for 5- and 6-field cron expressions with names, ranges, steps, lists
  and macros, with precise error messages.
- `nextRuns` in any IANA time zone using `Intl` only, with Vixie
  day-of-month/day-of-week semantics and documented DST behaviour.
- English descriptions (`describe`).
- `cron-explain` CLI with text and JSON output and a `--check` mode.
- Single-file `cron-explain.mjs` bundle for Node.js 20+.
