# Data Protection Impact Assessment (stub)

> Status: stub. A real DPIA is a launch gate (see
> `.agents/rules/safety-compliance.md` and the compliance section of
> `docs/MASTER-PLAN.md`). This placeholder records the intent from Phase 0.

## Why a DPIA

The product is likely to be accessed by children, which triggers heightened
obligations (e.g. COPPA, age-appropriate design codes). The primary mitigation
is structural: collect almost nothing.

## Data inventory (TODO - keep minimal)

| Data | Why collected | Retention | Shared with |
| --- | --- | --- | --- |
| Whitelist entries | Core function | While the family uses the product | No third parties |
| Device pairing token | Authorize a child device | Until revoked / rotated | No third parties |
| Health telemetry (anonymous) | Sync/playback reliability | Short, aggregate | No third parties |

## Principles applied

- No third-party ads/analytics SDKs in any consumer surface.
- No biometrics, no government identifiers, no behavioral profiling of a child.
- Separate parental consent before any third-party sharing; no indefinite
  retention; written retention policy.

## Open items (TODO)

- [ ] Finalize the data inventory once sync + pairing are implemented.
- [ ] Document the retention policy with concrete durations.
- [ ] Pursue kidSAFE+ COPPA Safe Harbor certification before public launch.
