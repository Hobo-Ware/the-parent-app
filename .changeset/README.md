# Changesets

This folder holds [Changesets](https://github.com/changesets/changesets). Add
one in any PR that changes a published package:

```bash
bun run changeset
```

Pick the affected packages and a semver bump, and describe the change in one
line. Changesets aggregate into release notes and version bumps. Internal-only
or scaffolding changes do not need one.
