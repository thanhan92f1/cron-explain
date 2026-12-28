# Contributing

Thanks for your interest in improving cron-explain!

* Open an issue first for larger changes.
* The package has no runtime dependencies; please keep it that way.
* Every behaviour change needs a test. Scheduling tests use fixed `from`
  instants and explicit time zones so they pass on any machine.

```sh
npm install
npm run typecheck && npm run lint && npm run format:check
npm test
npm run build && npm run bundle && npm run smoke
```

Write descriptive commit messages in the imperative mood and add an entry to
`CHANGELOG.md` under `[Unreleased]`.
