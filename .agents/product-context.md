# Product Context

Design and product framing for **The Parent App** (`the-parent-app`). Read this
to understand who we serve and the feel we are building toward, before making UX
or naming calls.

## The name

The product is **The Parent App**. Always written that way in user-facing copy
title case, definite article, no abbreviation. The package/repo identifier is
`the-parent-app`. The name is plain on purpose: it says exactly what it is, and
trust is built on plainness, not cleverness.

## Users

Two distinct roles, by design:

- **Parents (curators).** Range from non-technical to power users. The default
  experience must work for the *average* parent with zero setup - no developer
  steps, no keys, no jargon. Their job: confidently decide what their child can
  access, and feel in control without becoming a full-time gatekeeper.
- **Children (consumers).** From young kids to teens. They get a calm, simple,
  safe space populated only with what a parent approved. They are not surveilled
  and not nudged.

## Brand personality

**Trustworthy, private, calm, honest.** This is a tool a parent stakes their
child's safety on. It should feel dependable and transparent, never flashy,
gimmicky, or manipulative. Open-source and privacy-first are not footnotes
they are the brand.

*Voice (a light touch, never overwrought):* warm, a little literary, quietly
resolute - the register of someone who has thought hard about a small thing and
chosen to do it well. A measured dash of introspective, Disco-Elysium-flavored
rhetoric is welcome in **branding and marketing copy** (taglines, landing pages,
release notes): occasional skill-voice asides (`*Empathy [Easy]:* ...`),
capital-letter abstractions (the Noise, the Quiet Room), one good melancholic-
hopeful line. Use it like seasoning. Rules:
- **Never** in code, rule files, API responses, error messages, or anything
  functional - those stay literal and precise.
- One flourish per surface, not three. If it reads as a bit, cut it.
- It must always resolve to something true and useful; flavor never obscures the
  meaning.

## Emotional goals

- **Parents: confidence and ease.** Curating should feel quick and reassuring,
  not like administering a firewall.
- **Children: calm and delight within bounds.** The approved space should be
  pleasant and easy, never frustrating, never engineered to maximize time spent.

## Design principles

1. **Safety over engagement.** No dark patterns, no addictive loops, no
   infinite feeds, no nagging. We optimize for trust, not minutes.
2. **Curation is the product.** The value is the parent's choices, surfaced
   clearly - not an algorithm.
3. **Quiet, content-forward UI.** Chrome recedes; approved content is the star.
   Large, forgiving targets on consumer surfaces.
4. **Respect the user.** Reduced-motion support, accessible contrast, clear
   focus states, no auto-playing into the unknown.
5. **Honest by default.** Communicate what the tool can and cannot guarantee.
   Never imply a control is unbypassable when it is not.

## Anti-references

Avoid surveillance-app framing (reading a kid's messages, activity dashboards),
engagement-maximizing streaming aesthetics, gamified nagging, and anything that
treats the child as a subject to be monitored rather than a person to be
protected.
