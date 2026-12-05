# Threat Model (stub)

> Status: stub. Fill in as the architecture lands. Tracked from Phase 0.

## Assets

- The **whitelist** (what a child may access). Integrity is paramount - a
  widened whitelist is a safety failure.
- A child's **data** (minimal by design: pairing material, sync state).
- **Pairing tokens** granting a device read access to one family's whitelist.

## Trust boundaries

- Parent (curator) - authenticated, write-capable. A family is owned by a
  hobopass account; the owner token stays the credential for every owner route.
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
- Access requests from a child device are informational only. Approval adds a
  whitelist entry that the parent's browser signs; the server-side status never
  widens what a child can play.

## Parent links and recovery codes

A parent link (`#parent=...`) or recovery code carries the family id, the owner
token, and the signing key. Whoever holds one can rewrite the child's
whitelist, so the UI warns before showing it. It travels in the URL fragment,
which browsers never send to the server, and the page strips it from the
address bar once read.

## Account, vault and recovery

The hosted app signs parents in with hobopass, the shared Hoboware sign-in
server. A family has an optional owner, the hobopass user id. It is set when a
signed-in parent creates the family, or when a browser that already holds the
parent link claims it while signed in. A family with an owner cannot be claimed
by another account. The sign-in session never replaces the owner token: it only
decides who may claim a family, store a vault and list vaults.

The parent link is sealed in the browser with the PRF output of the parent's
hobopass passkey (AES-GCM, key derived with HKDF) and stored per family and
credential. The server holds only the sealed text and never sees the PRF output
or the signing key. A new browser signs in, fetches the sealed vaults of the
families the account owns, asks the passkey for the PRF output and opens the
vault locally. Whoever controls the hobopass account and holds the passkey can
open the family, so the account is part of the trust base. Browsers without PRF
keep the parent link and recovery code, which open a family with no account at
all. A parent who loses every browser, the passkey and the recovery code must
create a new family and pair each child device again.

When a hobopass account is deleted, hobopass sends a signed notice (HMAC over
the timestamp and body, five minute tolerance) and the app deletes every family
the account owns with all of its data.
