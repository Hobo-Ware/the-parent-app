const SIGN_OUT_ORIGIN = 'https://auth.hoboware.dev';

export const hobopassSignOutUrl = (returnTo: string) =>
  `${SIGN_OUT_ORIGIN}/sign-out?return_to=${encodeURIComponent(returnTo)}`;
