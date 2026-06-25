# Security Policy

The Parent App is trusted to protect children and to hold as little of their
data as possible. We take that seriously.

## Reporting a vulnerability

Please report security issues **privately** via GitHub's "Report a vulnerability"
(Security Advisories) on this repository, rather than opening a public issue.
Include steps to reproduce and the affected version/commit. We aim to acknowledge
within a few days.

Especially valuable reports:

- Any path that lets a consumer (child) surface reach **unapproved** content
  this breaks the core default-deny guarantee.
- Any leak of a child's data, or a way to feed a device an altered/widened
  whitelist (e.g. tampering with a sync bundle).
- Pairing-token theft, replay, or privilege escalation from a consumer device.

## Scope and honesty

No client-side control is unbypassable by a determined, technical teen
(sideloading, DNS-over-HTTPS, factory reset). We layer defenses and document the
limits honestly rather than overpromise. Reports that demonstrate a *new* class
of bypass are still welcome.

See [`.agents/rules/safety-compliance.md`](.agents/rules/safety-compliance.md)
for the data-minimization and privacy posture this project is built on.
