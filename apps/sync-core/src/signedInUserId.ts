import { type HobopassBinding } from './HobopassBinding';

export async function signedInUserId(
  hobopass: HobopassBinding | undefined,
  cookieHeader: string | undefined,
): Promise<string | null> {
  if (!hobopass) return null;
  const session = await hobopass.getSession(cookieHeader ?? null).catch(() => null);
  return session?.emailVerified ? session.userId : null;
}
