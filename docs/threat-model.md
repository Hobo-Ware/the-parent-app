# Threat Model (stub)

> Status: stub. Fill in as the architecture lands. Tracked from Phase 0.

## Assets

- The **whitelist** (what a child may access). Integrity is paramount - a
  widened whitelist is a safety failure.
- A child's **data** (minimal by design: pairing material, sync state).
- **Pairing tokens** granting a device read access to one family's whitelist.

## Trust boundaries

- Parent (curator) - authenticated, write-capable.
- Child (consumer) - read-only, no privileged actions.
- Sync transport (LAN / self-host / managed cloud) - untrusted in transit;
  bundles are signed.

## Threats to enumerate (TODO)

- [ ] Consumer surface reaching unapproved content (default-deny bypass).
- [ ] MITM feeding an altered/widened whitelist to a child device.
- [ ] Pairing-token theft, replay, or escalation.
- [ ] Curator-only code leaking into a consumer bundle (mitigated: boundary lint).
- [ ] Data exfiltration via a third-party SDK (mitigated: none in consumer apps).
- [ ] Self-host misconfiguration exposing the sync service.

## Mitigations in place (Phase 0)

- Default-deny enforced in `@the-parent-app/core` with invariant tests.
- Curator/consumer dependency boundary enforced by lint (CI-gated).
