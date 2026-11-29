import { type SyncClient } from '@the-parent-app/api-client';
import { SyncRequestError } from '@the-parent-app/api-client/SyncRequestError';
import { type CuratorStateStore } from '@the-parent-app/core/curatorState';
import { parseParentLink, type ParentLink } from '@the-parent-app/core/parentLink';
import { readParentCode } from './parentFragment';
import {
  adoptParentLink,
  createCuratorSession,
  restoreCuratorSession,
  type AdoptResult,
  type CuratorSession,
} from './session';

export type BootResult =
  | { readonly kind: 'ready'; readonly session: CuratorSession }
  | { readonly kind: 'setup'; readonly notice?: string }
  | { readonly kind: 'confirm-replace'; readonly link: ParentLink };

interface BootDeps {
  readonly client: SyncClient;
  readonly store: CuratorStateStore;
}

const ADOPT_NOTICE: Record<Extract<AdoptResult, { ok: false }>['reason'], string> = {
  'unknown-family':
    'That parent link points to a family the server does not know, or its access was removed.',
  'bad-keys': 'That parent link is damaged. Ask for a new one.',
  'bad-bundle':
    'That parent link does not match the list saved for its family, so it was not used.',
};

const INVALID_LINK = 'That parent link or recovery code is not valid.';

export async function adoptLink(deps: BootDeps & { link: ParentLink }): Promise<BootResult> {
  const result = await adoptParentLink(deps);
  return result.ok
    ? { kind: 'ready', session: result.session }
    : { kind: 'setup', notice: ADOPT_NOTICE[result.reason] };
}

/** For a code the parent pasted or opened: asks first if it would replace another family. */
export async function adoptCode(deps: BootDeps & { input: string }): Promise<BootResult> {
  const code = readParentCode(deps.input);
  const link = code ? parseParentLink(code) : null;
  if (!link) return { kind: 'setup', notice: INVALID_LINK };

  const saved = await deps.store.load();
  if (saved && saved.familyId !== link.familyId) return { kind: 'confirm-replace', link };
  return adoptLink({ ...deps, link });
}

export async function bootCurator(deps: BootDeps & { hash: string }): Promise<BootResult> {
  if (deps.hash.startsWith('#parent=')) return adoptCode({ ...deps, input: deps.hash });

  const hadSaved = (await deps.store.load()) !== null;
  const session = await restoreCuratorSession(deps);
  if (session) return { kind: 'ready', session };
  return hadSaved
    ? { kind: 'setup', notice: 'The family saved in this browser is no longer known to the server.' }
    : { kind: 'setup' };
}

function createFamilyError(e: unknown): string {
  if (!(e instanceof SyncRequestError)) return 'Could not reach the server. Try again in a moment.';
  if (e.status === 401) return 'That invite code was not accepted. Check it and try again.';
  if (e.status === 429) return 'Too many new families from this network. Try again in a minute.';
  if (e.status === 403 || e.status === 409) return 'The sign-up check failed. Try again.';
  return 'Could not reach the server. Try again in a moment.';
}

export async function createFamily(
  deps: BootDeps & { inviteCode?: string },
): Promise<{ session: CuratorSession } | { error: string }> {
  try {
    const signupSecret = deps.inviteCode || undefined;
    return { session: await createCuratorSession({ ...deps, signupSecret }) };
  } catch (e) {
    return { error: createFamilyError(e) };
  }
}
