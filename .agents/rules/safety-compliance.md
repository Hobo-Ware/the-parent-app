---
trigger: model_decision
globs: '**'
description: 'Child-safety and privacy compliance constraints (data minimization, consent, retention, certification posture). Read when handling any personal data, telemetry, third-party SDK, or auth.'
applyTo: '**'
---

# Safety & Compliance

This is a product for children. Compliance is a launch gate, not an afterthought,
and our minimal-data design is the primary mitigation - we collect almost nothing
to regulate. Treat the following as hard constraints.

## Data minimization

- Collect the least data that makes a guardrail work. The whitelist + a
  revocable device-pairing token is the baseline; justify anything beyond it.
- **No third-party ads/analytics SDKs in any consumer (child) surface.** Ever.
- No biometric data, no government identifiers, no behavioral profiling of a
  child.

## Consent, disclosure, retention

- Obtain separate, explicit parental consent before any data sharing; do not
  bundle "collect" and "share" into one consent.
- Disclose any third-party recipients (by name or category) and the purpose.
- **No indefinite retention.** Keep data only as long as the documented purpose
  requires, then delete. Honor a written retention policy.
- Watch time is kept as one total per channel per day and deleted after 30
  days (see `product-principles.md` section 4).

## Tokens & sync security

- Pairing tokens are short-lived, device-bound, read-only against one family's
  whitelist, and instantly revocable by the parent.
- Sync bundles are signed so a consumer device cannot be fed an altered or
  widened whitelist via a man-in-the-middle.

## Posture

- Bias every ambiguous data decision toward the more private option.
- When adding anything that touches personal data, a new SDK, telemetry, or an
  auth path, flag it for review against this file - do not land it silently.
- State limits honestly. No client-side control is unbypassable by a determined
  technical teen; document that rather than overpromise.
