import type { Request } from 'express';
import { generateToken } from '../../../utils/hash.utils';
import { baseCookieOptions, OAUTH_STATE_COOKIE } from '../config/cookie.config';

type StoreCallback = (err: Error | null, state?: string) => void;
type VerifyCallback = (
  err: Error | null,
  ok: boolean,
  info?: { message: string },
) => void;

/**
 * OAuth `state` (CSRF protection) kept in a short-lived httpOnly cookie,
 * so we don't need express-session.
 */
export class CookieStateStore {
  store(req: Request, callback: StoreCallback) {
    const state = generateToken(16);
    req.res?.cookie(OAUTH_STATE_COOKIE, state, {
      ...baseCookieOptions(),
      maxAge: 10 * 60 * 1000,
    });
    callback(null, state);
  }

  verify(req: Request, providedState: string, callback: VerifyCallback) {
    const expected = (req.cookies as Record<string, string> | undefined)?.[
      OAUTH_STATE_COOKIE
    ];
    req.res?.clearCookie(OAUTH_STATE_COOKIE, baseCookieOptions());
    if (!expected || expected !== providedState) {
      callback(null, false, { message: 'Invalid OAuth state' });
      return;
    }
    callback(null, true);
  }
}
