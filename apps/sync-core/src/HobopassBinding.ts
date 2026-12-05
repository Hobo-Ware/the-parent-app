export interface HobopassSession {
  readonly userId: string;
  readonly email: string | null;
  readonly emailVerified: boolean;
}

export interface HobopassBinding {
  getSession(cookieHeader: string | null): Promise<HobopassSession | null>;
}
