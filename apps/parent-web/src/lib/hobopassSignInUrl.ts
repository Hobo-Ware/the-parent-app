const SIGN_IN_ORIGIN = 'https://auth.hoboware.dev';

export const hobopassSignInUrl = (returnTo: string) =>
  `${SIGN_IN_ORIGIN}/?return_to=${encodeURIComponent(returnTo)}`;
