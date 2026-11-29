import { meetsSignupProof } from '@the-parent-app/core/signupProof';
import { type ChallengeSigner } from './challengeSigner';

const PURPOSE = 'signup';

export interface SignupChallenger {
  issue(nowMs: number): Promise<string>;
  /** The challenge id when the proof is valid and unexpired, else null. */
  redeem(input: { challenge: string; nonce: number; nowMs: number }): Promise<string | null>;
}

export function createSignupChallenger({
  signer,
  bits,
}: {
  signer: ChallengeSigner;
  bits: number;
}): SignupChallenger {
  return {
    issue: (nowMs) => signer.issue(PURPOSE, nowMs),

    async redeem({ challenge, nonce, nowMs }) {
      const id = await signer.verify(challenge, PURPOSE, nowMs);
      if (!id) return null;
      return (await meetsSignupProof({ challenge, nonce, bits })) ? id : null;
    },
  };
}
