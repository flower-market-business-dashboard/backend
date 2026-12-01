import type { CookieOptions } from 'express';
import { isDev } from '../../../utils/is-dev.utils';

export const ACCESS_TOKEN_COOKIE = 'access_token';
export const REFRESH_TOKEN_COOKIE = 'refresh_token';
export const OAUTH_STATE_COOKIE = 'oauth_state';

/** The refresh token is only ever sent to /api/auth/* (refresh, logout). */
export const REFRESH_TOKEN_PATH = '/api/auth';

export const baseCookieOptions = (): CookieOptions => ({
  httpOnly: true,
  secure: !isDev(),
  sameSite: 'lax',
  path: '/',
});
