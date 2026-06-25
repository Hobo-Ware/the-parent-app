import { describe, expect, test } from 'bun:test';
import { type WhitelistEntry } from '@the-parent-app/core/entry';
import { emptyWhitelist, fromEntries } from '@the-parent-app/core/whitelist';
import { buildRules } from './rules';

const meta = { title: 'Approved', addedAtMs: 1, addedBy: 'parent' };
const domain: WhitelistEntry = { kind: 'domain', domain: 'pbskids.org', ...meta };
const website: WhitelistEntry = { kind: 'website', urlPattern: 'https://example.com/*', ...meta };
const channel: WhitelistEntry = { kind: 'youtube', target: 'channel', refId: 'abc', ...meta };

describe('web-guard: buildRules (default-deny)', () => {
  test('an empty whitelist yields only the catch-all block rule', () => {
    const rules = buildRules(emptyWhitelist());
    expect(rules).toHaveLength(1);
    expect(rules[0]?.action.type).toBe('block');
    expect(rules[0]?.condition.resourceTypes).toContain('main_frame');
  });

  test('a domain entry adds an allow rule that outranks the block', () => {
    const rules = buildRules(fromEntries([domain]));
    const allow = rules.find((r) => r.action.type === 'allow');
    expect(allow?.condition.requestDomains).toEqual(['pbskids.org']);
    const block = rules.find((r) => r.action.type === 'block');
    expect((allow?.priority ?? 0) > (block?.priority ?? 0)).toBe(true);
  });

  test('a website entry maps to a urlFilter allow rule', () => {
    const rules = buildRules(fromEntries([website]));
    const allow = rules.find((r) => r.action.type === 'allow');
    expect(allow?.condition.urlFilter).toBe('https://example.com/*');
  });

  test('non-web entries (youtube/app/contact) produce no navigation rules', () => {
    const rules = buildRules(fromEntries([channel]));
    expect(rules).toHaveLength(1);
    expect(rules[0]?.action.type).toBe('block');
  });

  test('rule ids are unique and deterministic', () => {
    const a = buildRules(fromEntries([domain, website]));
    const b = buildRules(fromEntries([website, domain]));
    expect(a.map((r) => r.id)).toEqual([...new Set(a.map((r) => r.id))]);
    expect(a).toEqual(b);
  });
});
