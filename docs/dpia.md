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
| Access requests (what the child asked to watch or subscribe to: YouTube id, title, channel name, thumbnail URL, status, timestamps, asking device) | Let the parent approve or deny | 30 days from creation, then deleted on the next list call | No third parties |
| Family owner (the hobopass user id, nothing else about the account) | Tie a family to a signed-in parent and delete it with the account | Until the hobopass account is deleted, then every family it owns is deleted | hobopass (the shared Hoboware sign-in server) |
| Sealed parent vault (the parent link encrypted in the browser with a passkey key the server never sees) | Open the family on another device | Until the account or family is deleted | No third parties |
| Health telemetry (anonymous) | Sync/playback reliability | Short, aggregate | No third parties |

## Principles applied

- No third-party ads/analytics SDKs in any consumer surface.
- No biometrics, no government identifiers, no behavioral profiling of a child.
- Separate parental consent before any third-party sharing; no indefinite
  retention; written retention policy.

## Sign-in

Parents sign in with hobopass, the shared Hoboware sign-in server. hobopass holds
the parent's email address; this app stores only the hobopass user id on the
family. The app never receives or stores the email, and the child apps use no
sign-in at all. When a parent deletes their hobopass account, hobopass notifies
the app and every family the account owns is deleted with its devices, whitelist
bundle, access requests, push subscriptions, watch totals and sealed vaults.

## Access requests

A child can search YouTube and ask for a result; the ask is stored on the sync
server so the parent can decide on it. Its status is informational only: a
request never grants playback, only an entry in the parent-signed bundle does.
Only what the parent needs to recognise the item is kept (no search queries, no
viewing history), and every request older than 30 days is deleted lazily on
each list call, whatever its status. At most 50 pending requests per family are
accepted, which bounds both storage and nagging.

When a parent pastes a YouTube link, the sync server fetches the public oEmbed
or channel page from youtube.com to show a preview. Only the pasted link is
sent; nothing about the family or the child.

## Open items (TODO)

- [ ] Finalize the data inventory once sync + pairing are implemented.
- [ ] Document the retention policy with concrete durations.
- [ ] Pursue kidSAFE+ COPPA Safe Harbor certification before public launch.
